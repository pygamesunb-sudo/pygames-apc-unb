"""Gerador de um unico exercicio de APC para o Tutor de Exercicios.

O resultado e validado antes de voltar ao chat. A conversa seguinte nao gera
outro exercicio: ela recebe este objeto como contexto fixo.
"""

from __future__ import annotations

import ast
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata

from pydantic import ValidationError

from app.models.tutors import (
    ExerciseDifficulty,
    ExerciseInputType,
    ExerciseOutputType,
    ExerciseTopic,
    GeneratorTopic,
    PublicGeneratedExercise,
    TutorExercise,
)
from app.services.tutors.prompts import EXERCISE_GENERATOR_PROMPT

EXERCISE_TOPICS: dict[str, str] = {
    "entrada_saida": "Entrada e saída",
    "variaveis": "Variáveis",
    "strings": "Strings",
    "condicionais": "Condicionais",
    "while": "While",
    "for": "For",
    "listas": "Listas",
    "funcoes": "Funções",
    "recursao": "Recursão",
}

EXERCISE_DIFFICULTIES: dict[str, str] = {
    "facil": "Fácil",
    "medio": "Médio",
    "dificil": "Difícil",
}

GENERATOR_TOPICS: dict[str, str] = {
    "algoritmos": "Algoritmos e subalgoritmos",
    "variaveis": "Variáveis, valores e tipos",
    "sequenciais": "Estruturas sequenciais",
    "condicionais": "Estruturas condicionais",
    "repeticao": "Estruturas de repetição",
    "strings": "Agregados homogêneos — strings",
    "listas": "Agregados — listas e tuplas",
    "funcoes": "Funções",
    "dicionarios": "Agregados — dicionários",
    "recursao": "Recursividade",
    "entrada_saida": "Estruturas sequenciais",
    "operadores": "Variáveis, valores e tipos",
    "while": "Estruturas de repetição",
    "for": "Estruturas de repetição",
}

CANONICAL_TOPICS: dict[str, str] = {
    "algoritmos": "algoritmos",
    "variaveis": "variaveis",
    "operadores": "variaveis",
    "sequenciais": "sequenciais",
    "entrada_saida": "sequenciais",
    "condicionais": "condicionais",
    "repeticao": "repeticao",
    "while": "repeticao",
    "for": "repeticao",
    "strings": "strings",
    "listas": "listas",
    "funcoes": "funcoes",
    "dicionarios": "dicionarios",
    "recursao": "recursao",
}

TOPIC_OBJECTIVES: dict[str, tuple[str, ...]] = {
    "algoritmos": (
        "Pensamento computacional e lógica algorítmica",
        "Abstração e decomposição de problemas",
        "Pseudocódigo",
        "Desenvolvimento estruturado de programas",
    ),
    "variaveis": ("Operadores e expressões",),
    "sequenciais": ("Entrada, processamento e saída",),
    "condicionais": ("Operadores e expressões",),
    "repeticao": ("Testes e depuração",),
    "strings": ("Entrada, processamento e saída",),
    "listas": ("Abstração e decomposição de problemas",),
    "funcoes": (
        "Abstração e decomposição de problemas",
        "Desenvolvimento estruturado de programas",
    ),
    "dicionarios": ("Abstração e decomposição de problemas",),
    "recursao": (
        "Abstração e decomposição de problemas",
        "Noções de custo e complexidade",
    ),
}

TOPIC_REQUIREMENTS: dict[str, str] = {
    "algoritmos": "A solução define um subalgoritmo e o programa principal o chama.",
    "variaveis": "A solução guarda valores em variáveis e usa tipo e expressão.",
    "sequenciais": "A solução segue entrada, processamento e saída, sem decisão nem repetição.",
    "condicionais": "A solução toma uma decisão com if.",
    "repeticao": "A solução repete um trecho com for ou while.",
    "strings": "A solução trata o texto com operação de string, não só o lê.",
    "listas": "A solução organiza os dados em lista ou tupla.",
    "funcoes": "A solução define uma função com parâmetros e retorno e a chama.",
    "dicionarios": "A solução associa chaves e valores em um dicionário.",
    "recursao": "A solução tem caso-base e uma chamada recursiva que reduz o problema.",
}

_STRING_METHODS = {
    "upper", "lower", "strip", "lstrip", "rstrip", "split", "replace", "find",
    "count", "startswith", "endswith", "title", "capitalize", "join", "isdigit",
    "isalpha", "swapcase",
}
_LIST_METHODS = {"append", "extend", "pop", "insert", "sort", "reverse"}
_BANNED_CALLS = {"eval", "exec", "open", "__import__", "compile", "getattr", "setattr", "globals", "locals", "breakpoint"}

INPUT_TYPE_LABELS: dict[str, str] = {
    "inteiro": "número inteiro",
    "decimal": "número decimal",
    "string": "string",
    "varios_numeros": "vários números",
    "lista": "lista",
    "automatico": "automático",
}

OUTPUT_TYPE_LABELS: dict[str, str] = {
    "numero": "número",
    "texto": "texto",
    "booleano": "booleano",
    "lista": "lista",
    "automatico": "automático",
}

_PRIVATE_KEYS = {"reference_solution", "solution_explanation"}


class InvalidGeneratedExercise(ValueError):
    """O modelo nao devolveu um exercicio utilizavel."""


def _plain(value: str) -> str:
    folded = unicodedata.normalize("NFD", (value or "").casefold())
    return "".join(ch for ch in folded if unicodedata.category(ch) != "Mn")


def build_generator_messages(topic: ExerciseTopic, difficulty: ExerciseDifficulty) -> list[dict]:
    topic_label = EXERCISE_TOPICS[topic]
    difficulty_label = EXERCISE_DIFFICULTIES[difficulty]
    system = (
        "Voce cria um unico exercicio de Algoritmos e Programacao de Computadores "
        "para estudantes iniciantes.\n"
        "Regras:\n"
        "- Responda apenas com um objeto JSON, sem markdown.\n"
        "- O exercicio e resolvido em Python, sem bibliotecas externas.\n"
        "- Respeite o tema e a dificuldade pedidos.\n"
        "- O enunciado deve ser claro, possivel e sem ambiguidade.\n"
        "- Descreva a entrada, a saida e pelo menos um exemplo.\n"
        "- Nao inclua a solucao, o codigo pronto nem a explicacao da resposta.\n"
        "- Use exatamente estas chaves: titulo, tema, dificuldade, enunciado, "
        "entrada, saida, exemploEntrada, exemploSaida, conceitos.\n"
        "- conceitos e uma lista curta de strings.\n"
        f'- tema deve ser exatamente "{topic_label}".\n'
        f'- dificuldade deve ser exatamente "{difficulty_label}".'
    )
    return [
        {"role": "system", "content": system},
        {
            "role": "user",
            "content": (
                "Gere um exercicio.\n"
                f"Tema: {topic_label}\n"
                f"Dificuldade: {difficulty_label}"
            ),
        },
    ]


def parse_generated_exercise(
    raw: str,
    *,
    topic: ExerciseTopic,
    difficulty: ExerciseDifficulty,
) -> TutorExercise:
    text = (raw or "").strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start < 0 or end <= start:
        raise InvalidGeneratedExercise("Resposta sem JSON.")
    try:
        data = json.loads(text[start:end + 1])
        exercise = TutorExercise.model_validate(data)
    except (json.JSONDecodeError, ValidationError, TypeError) as exc:
        raise InvalidGeneratedExercise("JSON de exercicio invalido.") from exc

    expected_topic = EXERCISE_TOPICS[topic]
    expected_difficulty = EXERCISE_DIFFICULTIES[difficulty]
    if _plain(exercise.tema) != _plain(expected_topic):
        raise InvalidGeneratedExercise("O exercicio nao respeitou o tema.")
    if _plain(exercise.dificuldade) != _plain(expected_difficulty):
        raise InvalidGeneratedExercise("O exercicio nao respeitou a dificuldade.")
    return exercise.model_copy(update={
        "tema": expected_topic,
        "dificuldade": expected_difficulty,
    })


def build_interactive_generator_messages(
    *,
    theme: str,
    topic: GeneratorTopic,
    difficulty: ExerciseDifficulty,
    input_type: ExerciseInputType,
    output_type: ExerciseOutputType,
) -> list[dict]:
    canonical = CANONICAL_TOPICS[topic]
    topic_label = GENERATOR_TOPICS[topic]
    difficulty_label = EXERCISE_DIFFICULTIES[difficulty]
    objectives = "; ".join(TOPIC_OBJECTIVES[canonical])
    return [
        {"role": "system", "content": EXERCISE_GENERATOR_PROMPT},
        {
            "role": "user",
            "content": (
                "Crie um exercicio original.\n"
                f"Tema da historia: {theme}\n"
                f"Conteudo de APC: {topic_label}\n"
                f"Objetivos de aprendizagem: {objectives}\n"
                f"Resolucao de problemas reais e questoes ambientais: use o tema do estudante; "
                "nao troque o conteudo de APC por um texto sobre meio ambiente.\n"
                f"Exigencia do algoritmo: {TOPIC_REQUIREMENTS[canonical]}\n"
                f"Dificuldade: {difficulty_label}\n"
                f"Tipo de entrada: {INPUT_TYPE_LABELS[input_type]}\n"
                f"Tipo de saida: {OUTPUT_TYPE_LABELS[output_type]}\n"
                f'topic deve ser exatamente "{topic_label}".\n'
                f'difficulty deve ser exatamente "{difficulty_label}".'
            ),
        },
    ]


def _load_json_object(raw: str) -> dict:
    text = (raw or "").strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start < 0 or end <= start:
        raise InvalidGeneratedExercise("Resposta sem JSON.")
    try:
        data = json.loads(text[start:end + 1])
    except json.JSONDecodeError as exc:
        raise InvalidGeneratedExercise("JSON de exercicio invalido.") from exc
    if not isinstance(data, dict):
        raise InvalidGeneratedExercise("JSON de exercicio invalido.")
    return data


def _text_list(value, limit: int) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise InvalidGeneratedExercise("Lista do exercicio invalida.")
    cleaned = []
    for item in value:
        if not isinstance(item, str):
            raise InvalidGeneratedExercise("Item do exercicio invalido.")
        text = item.strip()
        if text:
            cleaned.append(text[:240])
    return cleaned[:limit]


def _example_matches(input_type: str, output_type: str, sample_input: str, sample_output: str) -> bool:
    incoming = sample_input.strip()
    outgoing = sample_output.strip()
    if not incoming or not outgoing:
        return False
    first = incoming.splitlines()[0].strip()
    if input_type == "inteiro" and not re.fullmatch(r"-?\d+", first):
        return False
    if input_type == "decimal" and not re.fullmatch(r"-?\d+(?:[.,]\d+)?", first):
        return False
    if input_type in {"varios_numeros", "lista"} and not re.search(r"\d", incoming):
        return False
    if output_type == "numero" and not re.search(r"\d", outgoing):
        return False
    return True


def _skill_text(canonical: str) -> str:
    return "; ".join(TOPIC_OBJECTIVES[canonical])[:180]


def _line_count(source: str) -> int:
    return sum(1 for line in source.splitlines() if line.strip())


def _calls_named(node: ast.AST, name: str) -> list[ast.Call]:
    found = []
    for child in ast.walk(node):
        if isinstance(child, ast.Call) and isinstance(child.func, ast.Name) and child.func.id == name:
            found.append(child)
    return found


def _call_inside(function: ast.FunctionDef, call: ast.Call) -> bool:
    return any(node is call for node in ast.walk(function))


def _reject_advanced(tree: ast.AST) -> None:
    banned_nodes = (
        ast.Import, ast.ImportFrom, ast.ClassDef, ast.Lambda, ast.AsyncFunctionDef,
        ast.Await, ast.Yield, ast.YieldFrom, ast.With, ast.Try, ast.Global, ast.Nonlocal,
    )
    for node in ast.walk(tree):
        if isinstance(node, banned_nodes):
            raise InvalidGeneratedExercise("O exercicio usa um recurso alem do Python introdutorio.")
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in _BANNED_CALLS:
            raise InvalidGeneratedExercise("O exercicio usa um recurso alem do Python introdutorio.")


def _has_string_work(tree: ast.AST) -> bool:
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute) and node.attr in _STRING_METHODS:
            return True
        if isinstance(node, ast.Subscript) and isinstance(node.slice, ast.Slice):
            return True
    return False


def _has_list_or_tuple(tree: ast.AST) -> bool:
    for node in ast.walk(tree):
        if isinstance(node, (ast.List, ast.Tuple)):
            return True
        if isinstance(node, ast.Attribute) and node.attr in _LIST_METHODS:
            return True
    return False


def _has_dict(tree: ast.AST) -> bool:
    for node in ast.walk(tree):
        if isinstance(node, ast.Dict):
            return True
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "dict":
            return True
    return False


def _function_facts(tree: ast.AST) -> list[dict]:
    facts = []
    for function in [node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)]:
        calls = _calls_named(tree, function.name)
        facts.append({
            "name": function.name,
            "returns": any(isinstance(node, ast.Return) and node.value is not None for node in ast.walk(function)),
            "recursive": any(_call_inside(function, call) for call in calls),
            "called_outside": any(not _call_inside(function, call) for call in calls),
            "has_if": any(isinstance(node, ast.If) for node in ast.walk(function)),
        })
    return facts


def _require_topic(tree: ast.AST, canonical: str, difficulty: str) -> None:
    loops = [node for node in ast.walk(tree) if isinstance(node, (ast.For, ast.While))]
    decisions = [node for node in ast.walk(tree) if isinstance(node, ast.If)]
    assignments = [node for node in ast.walk(tree) if isinstance(node, ast.Assign)]
    facts = _function_facts(tree)
    if canonical == "algoritmos":
        if not any(item["called_outside"] and not item["recursive"] for item in facts):
            raise InvalidGeneratedExercise("O algoritmo nao usa um subalgoritmo.")
        if difficulty == "facil" and (loops or any(item["recursive"] for item in facts)):
            raise InvalidGeneratedExercise("A dificuldade facil deste topico ficou avancada demais.")
    elif canonical == "variaveis":
        if not assignments:
            raise InvalidGeneratedExercise("O algoritmo nao trabalha variaveis.")
        if difficulty == "facil" and (loops or decisions or facts):
            raise InvalidGeneratedExercise("A dificuldade facil deste topico ficou avancada demais.")
    elif canonical == "sequenciais":
        if loops or decisions or facts or not assignments:
            raise InvalidGeneratedExercise("O algoritmo nao ficou sequencial.")
    elif canonical == "condicionais":
        if not decisions:
            raise InvalidGeneratedExercise("O algoritmo nao usa uma decisao.")
        if difficulty == "facil" and loops:
            raise InvalidGeneratedExercise("A dificuldade facil deste topico ficou avancada demais.")
    elif canonical == "repeticao":
        if not loops:
            raise InvalidGeneratedExercise("O algoritmo nao usa repeticao.")
        if difficulty == "facil" and len(loops) > 1:
            raise InvalidGeneratedExercise("A dificuldade facil deste topico ficou avancada demais.")
    elif canonical == "strings":
        if not _has_string_work(tree):
            raise InvalidGeneratedExercise("O algoritmo nao trabalha strings.")
    elif canonical == "listas":
        if not _has_list_or_tuple(tree):
            raise InvalidGeneratedExercise("O algoritmo nao trabalha lista ou tupla.")
    elif canonical == "funcoes":
        if not any(item["called_outside"] and item["returns"] and not item["recursive"] for item in facts):
            raise InvalidGeneratedExercise("O algoritmo nao usa uma funcao com retorno.")
    elif canonical == "dicionarios":
        if not _has_dict(tree):
            raise InvalidGeneratedExercise("O algoritmo nao usa dicionario.")
    elif canonical == "recursao":
        if not any(item["recursive"] and item["has_if"] for item in facts):
            raise InvalidGeneratedExercise("A recursao precisa de caso-base e chamada recursiva.")
        if difficulty == "facil" and (loops or len(facts) != 1 or _has_dict(tree)):
            raise InvalidGeneratedExercise("A recursao facil exige outro conceito alem do caso-base.")


def _require_difficulty(tree: ast.AST, source: str, difficulty: str) -> None:
    lines = _line_count(source)
    structures = [
        node for node in ast.walk(tree)
        if isinstance(node, (ast.If, ast.For, ast.While, ast.FunctionDef))
    ]
    if difficulty == "facil" and lines > 18:
        raise InvalidGeneratedExercise("A dificuldade facil ficou longa demais.")
    if difficulty == "medio" and lines > 40:
        raise InvalidGeneratedExercise("A dificuldade media ficou longa demais.")
    if difficulty == "dificil" and lines < 8 and len(structures) < 2:
        raise InvalidGeneratedExercise("A dificuldade dificil nao combina com um problema tao curto.")


def _solution_leaked(solution: str, *chunks: str) -> bool:
    compact = " ".join(solution.split())
    if len(compact) <= 24:
        return False
    return _plain(compact) in _plain(" ".join(chunks))


def _run_reference(code: str, sample_input: str) -> str:
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False, encoding="utf-8") as tmp:
            tmp.write(code)
            tmp_path = tmp.name
        proc = subprocess.run(
            [sys.executable, tmp_path],
            input=sample_input,
            capture_output=True,
            text=True,
            timeout=2,
        )
    except subprocess.TimeoutExpired as exc:
        raise InvalidGeneratedExercise("A solucao interna nao terminou a tempo.") from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)
    if proc.returncode != 0:
        raise InvalidGeneratedExercise("A solucao interna nao reproduz o exemplo.")
    return proc.stdout.strip()


def _validate_curriculum(
    *,
    theme: str,
    canonical: str,
    difficulty: str,
    title: str,
    story: str,
    statement: str,
    hints: list[str],
    solution: str,
    examples: list[dict],
) -> None:
    if _plain(theme) not in _plain(f"{title} {story} {statement}"):
        raise InvalidGeneratedExercise("A historia nao usa o tema pedido.")
    if "input(" not in solution:
        raise InvalidGeneratedExercise("O exemplo nao e lido pela solucao interna.")
    if _solution_leaked(solution, statement, story, " ".join(hints)):
        raise InvalidGeneratedExercise("A solucao apareceu no enunciado.")
    try:
        tree = ast.parse(solution)
    except SyntaxError as exc:
        raise InvalidGeneratedExercise("A solucao interna nao e Python valido.") from exc
    _reject_advanced(tree)
    _require_topic(tree, canonical, difficulty)
    _require_difficulty(tree, solution, difficulty)
    for example in examples:
        expected = str(example.get("output") or "").strip()
        produced = _run_reference(solution, str(example.get("input") or ""))
        if produced != expected:
            raise InvalidGeneratedExercise("A entrada e a saida do exemplo nao sao compativeis.")


def parse_interactive_exercise(
    raw: str,
    *,
    theme: str,
    topic: GeneratorTopic,
    difficulty: ExerciseDifficulty,
    input_type: ExerciseInputType,
    output_type: ExerciseOutputType,
) -> dict:
    data = _load_json_object(raw)
    expected_topic = GENERATOR_TOPICS[topic]
    expected_difficulty = EXERCISE_DIFFICULTIES[difficulty]
    if _plain(str(data.get("topic") or "")) != _plain(expected_topic):
        raise InvalidGeneratedExercise("O exercicio nao respeitou o conteudo.")
    if _plain(str(data.get("difficulty") or "")) != _plain(expected_difficulty):
        raise InvalidGeneratedExercise("O exercicio nao respeitou a dificuldade.")
    solution = str(data.get("reference_solution") or "").strip()
    if not solution:
        raise InvalidGeneratedExercise("O exercicio ficou sem solucao interna.")
    statement = str(data.get("statement") or "")
    if solution and len(solution) > 24 and solution in statement:
        raise InvalidGeneratedExercise("A solucao apareceu no enunciado.")
    data["topic"] = expected_topic
    data["difficulty"] = expected_difficulty
    data["skill"] = _skill_text(CANONICAL_TOPICS[topic])
    data["constraints"] = _text_list(data.get("constraints"), 8)
    data["hints"] = _text_list(data.get("hints"), 6)
    try:
        public = PublicGeneratedExercise.model_validate(data)
    except ValidationError as exc:
        raise InvalidGeneratedExercise("JSON de exercicio invalido.") from exc
    sample = public.examples[0]
    if not _example_matches(input_type, output_type, sample.input, sample.output):
        raise InvalidGeneratedExercise("A entrada e a saida do exemplo nao sao compativeis.")
    _validate_curriculum(
        theme=theme,
        canonical=CANONICAL_TOPICS[topic],
        difficulty=difficulty,
        title=public.title,
        story=public.story,
        statement=public.statement,
        hints=list(public.hints),
        solution=solution,
        examples=[item.model_dump() for item in public.examples],
    )
    stored = public.model_dump()
    stored["reference_solution"] = solution[:4000]
    stored["solution_explanation"] = str(data.get("solution_explanation") or "").strip()[:2000]
    stored["theme"] = theme.strip()[:80]
    stored["input_type"] = input_type
    stored["output_type"] = output_type
    return stored


def public_exercise(stored: dict | None) -> PublicGeneratedExercise | None:
    if not stored:
        return None
    visible = {key: value for key, value in stored.items() if key not in _PRIVATE_KEYS}
    visible.pop("theme", None)
    visible.pop("input_type", None)
    visible.pop("output_type", None)
    try:
        return PublicGeneratedExercise.model_validate(visible)
    except ValidationError:
        return None
