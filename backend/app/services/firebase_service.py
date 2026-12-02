"""servico de dominio do backend (firebase_service.py).

Branch comment: leitura academica do codigo, sem mudar o comportamento.
"""
import datetime
import json
import logging
import os

import firebase_admin
from firebase_admin import credentials, firestore

from app.config import settings

logger = logging.getLogger(__name__)

_db = None
_in_memory_db = {}
_use_local_fallback = False


class _PublicKeyCredential(credentials.Base):
    """Verifica ID token com as chaves publicas do Firebase, sem conta de servico."""

    def get_credential(self):
        import google.auth.credentials
        return google.auth.credentials.AnonymousCredentials()


class _StoredGoogleCredential(credentials.Base):
    """Reaproveita uma credencial Google ja obtida, sem gravar o token."""

    def __init__(self, google_creds):
        self._google_creds = google_creds

    def get_credential(self):
        return self._google_creds


# Cliente OAuth publico do Firebase CLI. Nao e segredo do projeto.
_FIREBASE_CLI_CLIENT_ID = "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com"
_FIREBASE_CLI_CLIENT_SECRET = "j9iVZfS8kkCEFUPaAeJV0sAi"


def _adc_available() -> bool:
    """Producao tem o metadata server. Localmente so conta um arquivo ADC de verdade."""
    cred_file = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if cred_file and os.path.exists(cred_file):
        return True
    if os.getenv("K_SERVICE") or os.getenv("FUNCTION_TARGET") or os.getenv("FUNCTION_NAME"):
        return True
    candidates = []
    appdata = os.getenv("APPDATA")
    if appdata:
        candidates.append(os.path.join(appdata, "gcloud", "application_default_credentials.json"))
    candidates.append(
        os.path.join(os.path.expanduser("~"), ".config", "gcloud", "application_default_credentials.json")
    )
    return any(os.path.exists(path) for path in candidates)


def _running_in_cloud() -> bool:
    return bool(os.getenv("K_SERVICE") or os.getenv("FUNCTION_TARGET") or os.getenv("FUNCTION_NAME"))


def _firebase_cli_config_path() -> str:
    return os.path.join(os.path.expanduser("~"), ".config", "configstore", "firebase-tools.json")


def _load_cli_google_credentials():
    """Usa o login local do Firebase CLI para ler o Firestore neste computador.

    Nao roda em Cloud Functions e nao grava o token em arquivo nem em log.
    """
    if _running_in_cloud():
        return None
    path = _firebase_cli_config_path()
    if not os.path.isfile(path):
        return None
    try:
        with open(path, encoding="utf-8") as handle:
            payload = json.load(handle)
        tokens = payload.get("tokens") if isinstance(payload, dict) else None
        if not isinstance(tokens, dict):
            return None
        access = str(tokens.get("access_token") or "").strip()
        refresh = str(tokens.get("refresh_token") or "").strip()
        if not access and not refresh:
            return None
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials

        expiry = None
        expires_at = tokens.get("expires_at")
        if isinstance(expires_at, (int, float)) and expires_at > 10**12:
            expiry = datetime.datetime.fromtimestamp(
                expires_at / 1000, datetime.timezone.utc
            ).replace(tzinfo=None)
        creds = Credentials(
            token=access or None,
            refresh_token=refresh or None,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=_FIREBASE_CLI_CLIENT_ID,
            client_secret=_FIREBASE_CLI_CLIENT_SECRET,
            expiry=expiry,
        )
        if not creds.valid and creds.refresh_token:
            creds.refresh(Request())
        if not creds.token:
            return None
        return creds
    except Exception:
        logger.warning("Sessao local do Firebase CLI indisponivel para o Firestore.")
        return None


def _firestore_credentials_ready() -> bool:
    cred_path = settings.resolved_credentials_path()
    if cred_path and os.path.exists(cred_path):
        return True
    if _adc_available():
        return True
    try:
        google_cred = firebase_admin.get_app().credential.get_credential()
    except Exception:
        return False
    import google.auth.credentials as google_credentials
    return not isinstance(google_cred, google_credentials.AnonymousCredentials)


def ensure_firebase_app() -> None:
    """Inicializa o Admin SDK com o projeto atual.

    Sem credencial local, nao usa Application Default: essa busca espera o
    metadata server e deixa a tela de conversa carregando ate falhar.
    """
    if firebase_admin._apps:
        return
    project_id = settings.resolved_firebase_project_id()
    if not project_id:
        raise RuntimeError("APP_PROJECT_ID / GCLOUD_PROJECT ausente.")
    options = {"projectId": project_id}
    cred_path = settings.resolved_credentials_path()
    if cred_path and os.path.exists(cred_path):
        firebase_admin.initialize_app(credentials.Certificate(cred_path), options)
        logger.info("Firebase Admin SDK inicializado com credenciais do arquivo.")
        return
    if _adc_available():
        firebase_admin.initialize_app(options=options)
        logger.info("Firebase Admin SDK inicializado com credenciais padrao de producao.")
        return
    cli_creds = _load_cli_google_credentials()
    if cli_creds is not None:
        firebase_admin.initialize_app(_StoredGoogleCredential(cli_creds), options)
        logger.info("Firebase Admin SDK inicializado com a sessao local do Firebase CLI.")
        return
    firebase_admin.initialize_app(_PublicKeyCredential(), options)
    logger.info("Firebase Admin SDK inicializado so para verificar ID token.")


def get_db():
    """Retorna a instancia do Firestore, inicializando o Firebase Admin SDK se necessario."""
    global _db, _use_local_fallback
    if _use_local_fallback:
        return None

    if _db is None:
        try:
            ensure_firebase_app()
            if not _firestore_credentials_ready():
                raise RuntimeError("Firestore local sem credencial; usando memoria.")
            _db = firestore.client()
        except Exception as e:
            logger.warning(
                "Nao foi possivel inicializar o Firebase Firestore: %s. "
                "Ativando banco de dados local temporario em memoria para este processo.",
                e
            )
            _use_local_fallback = True
            return None
    return _db


async def save_problem(problem_data: dict) -> str:
    """Salva o problema gerado no Firestore (ou em memoria se falhar) e retorna o ID do documento."""
    import uuid
    global _use_local_fallback
    db = get_db()
    if db is None:
        doc_id = str(uuid.uuid4())
        _in_memory_db[doc_id] = problem_data
        logger.info("Problema salvo em MEMORIA LOCAL com ID: %s", doc_id)
        return doc_id

    try:
        doc_ref = db.collection("problems").document()
        doc_ref.set(problem_data, timeout=5.0)
        logger.info("Problema salvo no Firestore com ID: %s", doc_ref.id)
        return doc_ref.id
    except Exception as e:
        logger.warning("Falha ao salvar no Firestore: %s. Ativando fallback local e salvando em memoria.", e)
        _use_local_fallback = True
        doc_id = str(uuid.uuid4())
        _in_memory_db[doc_id] = problem_data
        logger.info("Problema salvo em MEMORIA LOCAL (fallback) com ID: %s", doc_id)
        return doc_id


async def get_problem(problem_id: str) -> dict | None:
    """Busca um problema no Firestore (ou em memoria se falhar) pelo ID."""
    global _use_local_fallback
    db = get_db()
    if db is None:
        problem = _in_memory_db.get(problem_id)
        if problem:
            logger.info("Problema carregado da MEMORIA LOCAL com ID: %s", problem_id)
        return problem

    try:
        doc = db.collection("problems").document(problem_id).get(timeout=5.0)
        if doc.exists:
            return doc.to_dict()
    except Exception as e:
        logger.warning("Falha ao ler do Firestore: %s. Ativando fallback local e tentando na memoria.", e)
        _use_local_fallback = True
        return _in_memory_db.get(problem_id)
    return None


async def list_problems() -> list[dict]:
    """Retorna uma lista com todos os problemas salvos (Firestore ou memoria)."""
    global _use_local_fallback
    db = get_db()
    problems = []
    if db is None:
        for doc_id, problem in _in_memory_db.items():
            problems.append({
                "problem_id": doc_id,
                "title": problem.get("title", "Problema sem titulo"),
                "difficulty": problem.get("difficulty", "facil"),
                "topic": problem.get("topic", "Tema"),
                "hints": problem.get("hints", []),
                "solution_blocks": problem.get("solution_blocks", []),
                "description": problem.get("description", ""),
                "test_cases": problem.get("test_cases", [])
            })
        return sorted(problems, key=lambda x: x["title"])

    try:
        docs = db.collection("problems").get(timeout=5.0)
        for doc in docs:
            p_data = doc.to_dict()
            problems.append({
                "problem_id": doc.id,
                "title": p_data.get("title", "Problema sem titulo"),
                "difficulty": p_data.get("difficulty", "facil"),
                "topic": p_data.get("topic", "Tema"),
                "hints": p_data.get("hints", []),
                "solution_blocks": p_data.get("solution_blocks", []),
                "description": p_data.get("description", ""),
                "test_cases": p_data.get("test_cases", [])
            })
        return problems
    except Exception as e:
        logger.warning("Falha ao listar do Firestore: %s. Ativando fallback local.", e)
        _use_local_fallback = True
        for doc_id, problem in _in_memory_db.items():
            problems.append({
                "problem_id": doc_id,
                "title": problem.get("title", "Problema sem titulo"),
                "difficulty": problem.get("difficulty", "facil"),
                "topic": problem.get("topic", "Tema"),
                "hints": problem.get("hints", []),
                "solution_blocks": problem.get("solution_blocks", []),
                "description": problem.get("description", ""),
                "test_cases": problem.get("test_cases", [])
            })
        return sorted(problems, key=lambda x: x["title"])


# --- Sistema de Pontuação e Histórico de Usuários ---

_in_memory_users = {}
_in_memory_submissions = []


async def get_user_profile_data(uid: str) -> dict:
    """Recupera o perfil do usuario do Firestore ou memoria local. Se nao existir, cria um novo perfil."""
    global _use_local_fallback
    db = get_db()
    if db is None:
        if uid not in _in_memory_users:
            _in_memory_users[uid] = {
                "uid": uid,
                "email": "",
                "name": "Usuario Anonimo",
                "coding_points": 0,
                "total_score": 0,
                "games": {
                    "doodle": 0,
                    "snake": 0,
                    "invaders": 0
                },
                "solved_problems": []
            }
        return _in_memory_users[uid]

    try:
        user_ref = db.collection("users").document(uid)
        doc = user_ref.get(timeout=5.0)
        if doc.exists:
            return doc.to_dict()
        else:
            # Cria o documento do usuario inicialmente
            new_profile = {
                "uid": uid,
                "email": "",
                "name": "Usuario Anonimo",
                "coding_points": 0,
                "total_score": 0,
                "games": {
                    "doodle": 0,
                    "snake": 0,
                    "invaders": 0
                },
                "solved_problems": []
            }
            user_ref.set(new_profile, timeout=5.0)
            return new_profile
    except Exception as e:
        logger.warning("Falha ao ler perfil do Firestore: %s. Usando memoria local.", e)
        _use_local_fallback = True
        if uid not in _in_memory_users:
            _in_memory_users[uid] = {
                "uid": uid,
                "email": "",
                "name": "Usuario Anonimo",
                "coding_points": 0,
                "total_score": 0,
                "games": {
                    "doodle": 0,
                    "snake": 0,
                    "invaders": 0
                },
                "solved_problems": []
            }
        return _in_memory_users[uid]


async def save_submission_to_db(
    uid: str,
    email: str,
    name: str,
    problem_id: str,
    problem_title: str,
    code: str,
    score: int,
    all_passed: bool
) -> dict:
    """
    Salva a submissao no Firestore e atualiza os pontos do usuario.
    Retorna o perfil atualizado do usuario com seus novos pontos.
    """
    import uuid
    from datetime import datetime
    global _use_local_fallback

    submission_id = str(uuid.uuid4())
    submission_data = {
        "submission_id": submission_id,
        "uid": uid,
        "email": email,
        "name": name,
        "problem_id": problem_id,
        "problem_title": problem_title,
        "code": code,
        "score": score,
        "all_passed": all_passed,
        "timestamp": datetime.utcnow().isoformat()
    }

    db = get_db()
    if db is None:
        _in_memory_submissions.append(submission_data)
        # Limita historico em memoria
        if len(_in_memory_submissions) > 100:
            _in_memory_submissions.pop(0)

        # Atualiza pontos em memoria
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name

        if all_passed and problem_id not in profile.get("solved_problems", []):
            if "solved_problems" not in profile:
                profile["solved_problems"] = []
            profile["solved_problems"].append(problem_id)
            profile["coding_points"] = profile.get("coding_points", 0) + 50
            profile["total_score"] = profile["coding_points"] + sum(profile.get("games", {}).values())

        _in_memory_users[uid] = profile
        return profile

    try:
        # Salva submissao
        db.collection("submissions").document(submission_id).set(submission_data, timeout=5.0)

        # Atualiza perfil do usuario de forma direta
        user_ref = db.collection("users").document(uid)
        doc = user_ref.get(timeout=5.0)
        profile = doc.to_dict() if doc.exists else {
            "uid": uid,
            "email": email,
            "name": name,
            "coding_points": 0,
            "total_score": 0,
            "games": {
                "doodle": 0,
                "snake": 0,
                "invaders": 0
            },
            "solved_problems": []
        }

        profile["email"] = email
        profile["name"] = name

        # Concede 50 pontos apenas se resolveu 100% o exercicio pela primeira vez
        solved_list = profile.get("solved_problems", [])
        if all_passed and problem_id not in solved_list:
            solved_list.append(problem_id)
            profile["solved_problems"] = solved_list
            profile["coding_points"] = profile.get("coding_points", 0) + 50

        # Recalcula total_score
        games_dict = profile.get("games", {"doodle": 0, "snake": 0, "invaders": 0})
        profile["total_score"] = profile.get("coding_points", 0) + sum(games_dict.values())

        user_ref.set(profile, timeout=5.0)
        return profile
    except Exception as e:
        logger.exception("Erro ao salvar submissao no Firestore: %s", e)
        # Fallback para memoria local em caso de erro no Firestore
        _use_local_fallback = True
        _in_memory_submissions.append(submission_data)
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name
        if all_passed and problem_id not in profile.get("solved_problems", []):
            profile["solved_problems"].append(problem_id)
            profile["coding_points"] = profile.get("coding_points", 0) + 50
            profile["total_score"] = profile["coding_points"] + sum(profile.get("games", {}).values())
        _in_memory_users[uid] = profile
        return profile


async def update_user_game_score(uid: str, email: str, name: str, game_key: str, score: int) -> dict:
    """
    Atualiza o highscore do usuario em um determinado minigame e recalculao total_score.
    Retorna o perfil atualizado do usuario.
    """
    global _use_local_fallback
    db = get_db()
    if db is None:
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name
        games = profile.setdefault("games", {"doodle": 0, "snake": 0, "invaders": 0})
        current_high = games.get(game_key, 0)
        if score > current_high:
            games[game_key] = score
            profile["total_score"] = profile.get("coding_points", 0) + sum(games.values())
            _in_memory_users[uid] = profile
        return profile

    try:
        user_ref = db.collection("users").document(uid)
        doc = user_ref.get(timeout=5.0)
        profile = doc.to_dict() if doc.exists else {
            "uid": uid,
            "email": email,
            "name": name,
            "coding_points": 0,
            "total_score": 0,
            "games": {
                "doodle": 0,
                "snake": 0,
                "invaders": 0
            },
            "solved_problems": []
        }

        profile["email"] = email
        profile["name"] = name
        games = profile.setdefault("games", {"doodle": 0, "snake": 0, "invaders": 0})
        current_high = games.get(game_key, 0)

        if score > current_high:
            games[game_key] = score
            profile["total_score"] = profile.get("coding_points", 0) + sum(games.values())
            user_ref.set(profile, timeout=5.0)
            logger.info("Highscore de %s no jogo %s atualizado para %d!", name, game_key, score)
        return profile
    except Exception as e:
        logger.exception("Erro ao salvar recorde de jogo no Firestore: %s", e)
        # Fallback local
        _use_local_fallback = True
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name
        games = profile.setdefault("games", {"doodle": 0, "snake": 0, "invaders": 0})
        current_high = games.get(game_key, 0)
        if score > current_high:
            games[game_key] = score
            profile["total_score"] = profile.get("coding_points", 0) + sum(games.values())
            _in_memory_users[uid] = profile
        return profile


def _whole_number(value) -> int:
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def _solved_count(profile: dict) -> int:
    solved = profile.get("solved_problems")
    if isinstance(solved, list):
        return len(solved)
    return _whole_number(profile.get("solved_count"))


def public_score_row(profile: dict) -> dict:
    """Linha publica do ranking. Nao leva chave, gabarito nem lista interna de exercicios."""
    games = profile.get("games") if isinstance(profile.get("games"), dict) else {}
    photo = profile.get("photo_url")
    return {
        "uid": str(profile.get("uid") or ""),
        "name": str(profile.get("name") or ""),
        "email": str(profile.get("email") or ""),
        "photo_url": photo if isinstance(photo, str) else "",
        "total_score": _whole_number(profile.get("total_score")),
        "coding_points": _whole_number(profile.get("coding_points")),
        "solved_count": _solved_count(profile),
        "games": {
            "doodle": _whole_number(games.get("doodle")),
            "snake": _whole_number(games.get("snake")),
            "invaders": _whole_number(games.get("invaders")),
        },
    }


def learning_board_row(profile: dict) -> dict | None:
    """Linha publica do placar de aprendizados. Nao leva chave nem e-mail."""
    points = _whole_number(profile.get("coding_points"))
    solved_count = _solved_count(profile)
    if points <= 0 and solved_count <= 0:
        return None
    photo = profile.get("photo_url")
    return {
        "uid": str(profile.get("uid") or ""),
        "name": str(profile.get("name") or ""),
        "photo_url": photo if isinstance(photo, str) else "",
        "coding_points": points,
        "solved_count": solved_count,
    }


async def _load_ranked_profiles(order_field: str) -> list[dict]:
    """Le os perfis ordenados. Uma falha desta consulta nao troca o restante da API para memoria."""
    db = get_db()
    if db is None:
        return list(_in_memory_users.values())
    try:
        docs = (
            db.collection("users")
            .order_by(order_field, direction=firestore.Query.DESCENDING)
            .limit(50)
            .get(timeout=5.0)
        )
        return [doc.to_dict() or {} for doc in docs]
    except Exception as e:
        logger.warning("Falha ao obter ranking do Firestore: %s", e)
        return []


async def get_learning_leaderboard_data() -> list[dict]:
    """Ordena pelo XP de programacao, sem os pontos de fliperama."""
    rows = await _load_ranked_profiles("total_score")
    ranked = []
    for profile in rows:
        public = learning_board_row(profile)
        if public:
            ranked.append(public)
    ranked.sort(key=lambda item: item["coding_points"], reverse=True)
    return ranked[:50]


async def get_leaderboard_data() -> list[dict]:
    """Retorna os melhores usuarios ordenados por total_score descendente."""
    rows = [public_score_row(profile) for profile in await _load_ranked_profiles("total_score")]
    rows.sort(key=lambda item: item["total_score"], reverse=True)
    return rows[:50]


async def get_all_submissions_history() -> list[dict]:
    """Retorna as submissoes mais recentes de todos os usuarios."""
    global _use_local_fallback
    db = get_db()
    if db is None:
        return sorted(_in_memory_submissions, key=lambda x: x.get("timestamp", ""), reverse=True)[:50]

    try:
        sub_ref = db.collection("submissions").order_by("timestamp", direction=firestore.Query.DESCENDING).limit(50)
        docs = sub_ref.get(timeout=5.0)
        submissions = []
        for doc in docs:
            submissions.append(doc.to_dict())
        return submissions
    except Exception as e:
        logger.warning("Falha ao obter submissoes do Firestore: %s. Ativando fallback local.", e)
        _use_local_fallback = True
        return sorted(_in_memory_submissions, key=lambda x: x.get("timestamp", ""), reverse=True)[:50]


async def register_solved_exercise_points(uid: str, email: str, name: str, exercise_id: str) -> dict:
    """
    Registra um exercicio interativo resolvido do Docs, concedendo 50 pontos se resolvido pela primeira vez.
    Retorna o perfil atualizado do usuario.
    """
    global _use_local_fallback
    db = get_db()
    if db is None:
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name
        solved_list = profile.setdefault("solved_problems", [])
        if exercise_id not in solved_list:
            solved_list.append(exercise_id)
            profile["coding_points"] = profile.get("coding_points", 0) + 50
            profile["total_score"] = profile.get("coding_points", 0) + sum(profile.setdefault("games", {"doodle": 0, "snake": 0, "invaders": 0}).values())
            _in_memory_users[uid] = profile
        return profile

    try:
        user_ref = db.collection("users").document(uid)
        doc = user_ref.get(timeout=5.0)
        profile = doc.to_dict() if doc.exists else {
            "uid": uid,
            "email": email,
            "name": name,
            "coding_points": 0,
            "total_score": 0,
            "games": {
                "doodle": 0,
                "snake": 0,
                "invaders": 0
            },
            "solved_problems": []
        }

        profile["email"] = email
        profile["name"] = name
        solved_list = profile.get("solved_problems", [])
        
        if exercise_id not in solved_list:
            solved_list.append(exercise_id)
            profile["solved_problems"] = solved_list
            profile["coding_points"] = profile.get("coding_points", 0) + 50
            games_dict = profile.get("games", {"doodle": 0, "snake": 0, "invaders": 0})
            profile["total_score"] = profile.get("coding_points", 0) + sum(games_dict.values())
            user_ref.set(profile, timeout=5.0)
            logger.info("Exercicio %s registrado para %s. Novos pontos: %d", exercise_id, name, profile["coding_points"])
        return profile
    except Exception as e:
        logger.exception("Erro ao salvar exercicio no Firestore: %s", e)
        _use_local_fallback = True
        profile = await get_user_profile_data(uid)
        profile["email"] = email
        profile["name"] = name
        solved_list = profile.setdefault("solved_problems", [])
        if exercise_id not in solved_list:
            solved_list.append(exercise_id)
            profile["coding_points"] = profile.get("coding_points", 0) + 50
            profile["total_score"] = profile.get("coding_points", 0) + sum(profile.setdefault("games", {"doodle": 0, "snake": 0, "invaders": 0}).values())
            _in_memory_users[uid] = profile
        return profile

