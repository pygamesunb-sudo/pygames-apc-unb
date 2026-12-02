const MAX_BYTES = 512 * 1024;

const NAMED_ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

const HIDDEN_TAGS = new Set([
  'answer',
  'gabarito',
  'resposta',
  'correctresponse',
  'responsedeclaration',
  'responseprocessing',
  'outcomedeclaration',
  'solution',
  'solucao',
  'feedback',
]);

const APC_TOPICS = new Set([
  'entrada_saida',
  'variaveis',
  'operadores',
  'condicionais',
  'while',
  'for',
  'strings',
  'listas',
  'funcoes',
  'recursao',
]);

export function assertSafeXml(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('O arquivo XML está vazio.');
  }
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error('O arquivo passa de 512 KB.');
  }
  if (/<!doctype|<!entity|<!element|<!attlist|<!notation/i.test(text)) {
    throw new Error('DTD e entidades externas não são aceitos.');
  }
  if (/&(?!(?:lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(text)) {
    throw new Error('Entidades XML personalizadas não são aceitas.');
  }
}

function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (all, token) => {
    const lower = token.toLowerCase();
    if (NAMED_ENTITIES[lower]) return NAMED_ENTITIES[lower];
    const code = lower.startsWith('#x')
      ? Number.parseInt(lower.slice(2), 16)
      : Number.parseInt(lower.slice(1), 10);
    if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
    return String.fromCodePoint(code);
  });
}

export function plainText(value) {
  const decoded = decodeEntities(String(value || ''));
  return decoded
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/\s(?:on\w+|href|src)\s*=\s*(['"]).*?\1/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([A-Za-z0-9:_-]+)\s*=\s*"([^"]*)"|([A-Za-z0-9:_-]+)\s*=\s*'([^']*)'/g;
  let match = re.exec(raw);
  while (match) {
    const name = (match[1] || match[3] || '').toLowerCase();
    attrs[name] = decodeEntities(match[2] ?? match[4] ?? '');
    match = re.exec(raw);
  }
  return attrs;
}

function parseTree(xml) {
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([A-Za-z0-9:_-]+)\s*>|<([A-Za-z0-9:_-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match = re.exec(xml);
  while (match) {
    if (match[1] !== undefined && match[0].startsWith('<![CDATA[')) {
      stack[stack.length - 1].text += match[1];
    } else if (match[2]) {
      const name = match[2].toLowerCase();
      while (stack.length > 1 && stack[stack.length - 1].name !== name) stack.pop();
      if (stack.length > 1) stack.pop();
    } else if (match[3]) {
      const node = {
        name: match[3].toLowerCase(),
        attrs: parseAttrs(match[4] || ''),
        children: [],
        text: '',
      };
      stack[stack.length - 1].children.push(node);
      if (match[5] !== '/') stack.push(node);
    } else if (match[6]) {
      stack[stack.length - 1].text += match[6];
    }
    match = re.exec(xml);
  }
  return root;
}

function childrenNamed(node, name) {
  return (node.children || []).filter((child) => child.name === name && !HIDDEN_TAGS.has(child.name));
}

function firstText(node, path) {
  let current = [node];
  for (const part of path) {
    current = current.flatMap((item) => childrenNamed(item, part));
    if (!current.length) return '';
  }
  return plainText(current.map((item) => item.text).join(' '));
}

function nodeText(node) {
  const own = plainText(node.text);
  const nested = node.children
    .filter((child) => !HIDDEN_TAGS.has(child.name))
    .map(nodeText)
    .filter(Boolean);
  return plainText([own, ...nested].filter(Boolean).join(' '));
}

function explicitTopic(value) {
  const token = plainText(value || '').toLowerCase().replace(/\s+/g, '_');
  return APC_TOPICS.has(token) ? token : '';
}

function questionShell(partial) {
  return {
    id: partial.id,
    title: partial.title || '',
    type: partial.type || '',
    topic: partial.topic || '',
    difficulty: partial.difficulty || '',
    statement: partial.statement || '',
    input: partial.input || '',
    output: partial.output || '',
    exampleInput: partial.exampleInput || '',
    exampleOutput: partial.exampleOutput || '',
    concepts: partial.concepts || [],
  };
}

function fromMoodle(root) {
  const quiz = root.children.find((child) => child.name === 'quiz');
  if (!quiz) return null;
  const questions = childrenNamed(quiz, 'question')
    .filter((item) => (item.attrs.type || '').toLowerCase() !== 'category')
    .map((item, index) => questionShell({
      id: item.attrs.id || `moodle-${index + 1}`,
      title: firstText(item, ['name', 'text']),
      type: item.attrs.type || '',
      topic: explicitTopic(firstText(item, ['tags', 'tag', 'text'])),
      statement: firstText(item, ['questiontext', 'text']),
    }))
    .filter((item) => item.statement);
  return { format: 'moodle', title: '', questions };
}

function fromQti(root) {
  const nodes = [];
  const visit = (node) => {
    if (node.name === 'assessmentitem' || node.name === 'item') nodes.push(node);
    node.children.forEach(visit);
  };
  root.children.forEach(visit);
  if (!nodes.length && root.children.every((child) => child.name !== 'questestinterop' && child.name !== 'assessmenttest')) {
    return null;
  }
  const questions = nodes.map((item, index) => {
    const body = childrenNamed(item, 'itembody')[0];
    return questionShell({
      id: item.attrs.identifier || item.attrs.id || `qti-${index + 1}`,
      title: plainText(item.attrs.title || ''),
      type: item.attrs.type || 'qti',
      statement: body ? nodeText(body) : '',
    });
  }).filter((item) => item.statement);
  if (!questions.length && !root.children.some((child) => ['questestinterop', 'assessmenttest', 'assessmentitem'].includes(child.name))) {
    return null;
  }
  return { format: 'qti', title: '', questions };
}

function fromSimpleList(root) {
  const exam = root.children.find((child) => child.name === 'prova' || child.name === 'lista');
  if (!exam) return null;
  const questions = childrenNamed(exam, 'questao').map((item, index) => {
    const example = childrenNamed(item, 'exemplo')[0];
    const concepts = childrenNamed(item, 'conceito').map((concept) => plainText(concept.text)).filter(Boolean);
    return questionShell({
      id: item.attrs.id || `questao-${index + 1}`,
      title: firstText(item, ['titulo']),
      type: item.attrs.tipo || '',
      topic: explicitTopic(item.attrs.conteudo || item.attrs.topico || ''),
      difficulty: plainText(item.attrs.dificuldade || ''),
      statement: firstText(item, ['enunciado']),
      input: firstText(item, ['entrada']),
      output: firstText(item, ['saida']),
      exampleInput: example ? firstText(example, ['entrada']) : '',
      exampleOutput: example ? firstText(example, ['saida']) : '',
      concepts,
    });
  }).filter((item) => item.statement || item.title);
  return {
    format: 'lista',
    title: plainText(exam.attrs.titulo || exam.attrs.nome || ''),
    questions,
  };
}

export function tutorExercisePayload(question) {
  const concepts = (question.concepts || []).map((item) => item.trim()).filter(Boolean).slice(0, 8);
  const fields = {
    titulo: (question.title || '').trim(),
    tema: (question.topic || '').trim(),
    dificuldade: (question.difficulty || '').trim(),
    enunciado: (question.statement || '').trim(),
    entrada: (question.input || '').trim(),
    saida: (question.output || '').trim(),
    exemploEntrada: (question.exampleInput || '').trim(),
    exemploSaida: (question.exampleOutput || '').trim(),
  };
  if (Object.values(fields).some((value) => !value) || concepts.length === 0) return null;
  return {
    titulo: fields.titulo.slice(0, 140),
    tema: fields.tema.slice(0, 80),
    dificuldade: fields.dificuldade.slice(0, 40),
    enunciado: fields.enunciado.slice(0, 2500),
    entrada: fields.entrada.slice(0, 800),
    saida: fields.saida.slice(0, 800),
    exemploEntrada: fields.exemploEntrada.slice(0, 800),
    exemploSaida: fields.exemploSaida.slice(0, 800),
    conceitos: concepts.map((item) => item.slice(0, 80)),
  };
}

export function parseExamXml(text) {
  assertSafeXml(text);
  const tree = parseTree(text);
  const parsed = fromSimpleList(tree) || fromMoodle(tree) || fromQti(tree);
  if (!parsed) {
    throw new Error('Formato não reconhecido. A leitura procurou lista simples, Moodle XML e IMS QTI.');
  }
  if (!parsed.questions.length) {
    throw new Error('Nenhuma questão com enunciado foi encontrada.');
  }
  return {
    format: parsed.format,
    title: parsed.title,
    questions: parsed.questions.map((question, index) => ({
      ...question,
      title: question.title || `Questão ${index + 1}`,
    })),
  };
}
