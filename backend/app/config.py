"""Le a configuracao do ambiente sem espalhar segredo pelo codigo.

Branch comment: leitura academica do codigo, sem mudar o comportamento.
"""
import os
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve o caminho do arquivo .env dinamicamente baseado na localizacao do config.py
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_PATH = os.path.join(BASE_DIR, ".env")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_PATH, env_file_encoding="utf-8")

    openrouter_api_key: str = ""
    openrouter_model: str = "nvidia/nemotron-3-super-120b-a12b:free"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    tutor_model: str = "gemini-3.5-flash-lite"
    tutor_daily_limit: int = 40
    fb_credentials_path: str = "./firebase_credentials.json"
    # Nao use FIREBASE_PROJECT_ID no .env: o deploy das Functions rejeita o prefixo FIREBASE_.
    app_project_id: str = "pygamesapcprojeto"
    cors_origins: str = ""
    app_public_url: str = ""
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    testing_bypass_auth: bool = False
    beecrowd_api_base_url: str = "https://api.beecrowd.com.br"
    beecrowd_api_email: str = ""
    beecrowd_api_password: str = ""
    beecrowd_api_token: str = ""
    beecrowd_cache_ttl: int = 86400

    def beecrowd_configured(self) -> bool:
        return bool((self.beecrowd_api_email or "").strip() and (self.beecrowd_api_password or "").strip())

    def resolved_credentials_path(self) -> str:
        """Caminho da conta de servico. Caminho relativo vale a partir da pasta backend."""
        raw = (self.fb_credentials_path or "").strip()
        if not raw:
            return ""
        if os.path.isabs(raw):
            return raw
        return os.path.normpath(os.path.join(BASE_DIR, raw))

    def resolved_firebase_project_id(self) -> str:
        """ID do projeto atual. Em Cloud Functions o GCP injeta GCLOUD_PROJECT."""
        try:
            import firebase_admin

            if firebase_admin._apps:
                project_id = (firebase_admin.get_app().project_id or "").strip()
                if project_id:
                    return project_id
        except Exception:
            pass
        return (
            os.getenv("GCLOUD_PROJECT", "").strip()
            or os.getenv("GOOGLE_CLOUD_PROJECT", "").strip()
            or (self.app_project_id or "").strip()
        )

    def openrouter_referer(self) -> str:
        """Referer enviado ao OpenRouter. Nao aponta para o Hosting antigo."""
        return (self.app_public_url or "").strip() or "https://pygamesapcprojeto.web.app"

    def load_from_firebase(self):
        """
        Carrega configuracoes do .env direto do Firebase Firestore para permitir
        armazenamento de variaveis confidenciais na nuvem de forma segura.
        """
        import threading

        def run_load():
            import firebase_admin
            from firebase_admin import credentials, firestore

            # Verifica se o Firebase Admin SDK ja foi inicializado por este ou outro modulo
            if not firebase_admin._apps:
                try:
                    credentials_path = self.resolved_credentials_path()
                    if credentials_path and os.path.exists(credentials_path):
                        cred = credentials.Certificate(credentials_path)
                        firebase_admin.initialize_app(cred)
                    else:
                        try:
                            # Tenta usar as credenciais padrão do GCP/Firebase (produção)
                            firebase_admin.initialize_app()
                        except Exception:
                            # Fallback local sem credenciais
                            import google.auth.credentials
                            project_id = self.resolved_firebase_project_id()
                            if not project_id:
                                print("[Config] APP_PROJECT_ID / GCLOUD_PROJECT ausente. Mantendo configuracao local.")
                                return
                            firebase_admin.initialize_app(
                                credential=google.auth.credentials.AnonymousCredentials(),
                                options={
                                    'projectId': project_id
                                }
                            )
                except Exception as e:
                    print(f"[Config] Nao foi possivel inicializar o Firebase Admin SDK: {e}")
                    return

            try:
                db = firestore.client()
                doc_ref = db.collection("system_config").document("env").get(timeout=3.0)
                if doc_ref.exists:
                    firebase_env = doc_ref.to_dict()
                    for key, value in firebase_env.items():
                        key_lower = key.lower()
                        if hasattr(self, key_lower):
                            setattr(self, key_lower, value)
                        # Sincroniza também com o os.environ para consistencia no processo
                        os.environ[key.upper()] = str(value)
                    print("[Config] Variaveis de ambiente (.env) carregadas com sucesso do Firebase Firestore (colecao: system_config/env).")
                else:
                    print("[Config] Aviso: O documento 'system_config/env' nao foi encontrado no Firestore. Usando .env local.")
            except Exception as e:
                print(f"[Config] Aviso: Erro ao carregar configuracoes do Firestore (usando .env local): {e}")

        # Executa em uma thread separada com um timeout limite para nao bloquear a inicializacao
        t = threading.Thread(target=run_load)
        t.daemon = True
        t.start()
        t.join(timeout=3.0)
        if t.is_alive():
            print("[Config] Aviso: A busca de configuracoes no Firestore expirou (timeout de 3s). Continuando com .env local.")

settings = Settings()
