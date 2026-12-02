/**
 * Combinações locais da MIRA. Cada item usa um valor que o formulário já oferece.
 * O sorteio não chama a Gemini.
 */
import { EXERCISE_DIFFICULTIES, EXERCISE_TOPICS, INPUT_TYPES, OUTPUT_TYPES } from './tutorExerciseModel.js';

export const MIRA_SURPRISES = [
  {
    theme: 'exploração espacial',
    topic: 'condicionais',
    difficulty: 'facil',
    inputType: 'inteiro',
    outputType: 'texto',
  },
  {
    theme: 'aventura RPG',
    topic: 'listas',
    difficulty: 'medio',
    inputType: 'lista',
    outputType: 'numero',
  },
  {
    theme: 'laboratório científico',
    topic: 'recursao',
    difficulty: 'medio',
    inputType: 'inteiro',
    outputType: 'numero',
  },
  {
    theme: 'Minecraft',
    topic: 'algoritmos',
    difficulty: 'facil',
    inputType: 'inteiro',
    outputType: 'numero',
  },
  {
    theme: 'escola',
    topic: 'variaveis',
    difficulty: 'facil',
    inputType: 'varios_numeros',
    outputType: 'numero',
  },
  {
    theme: 'receita de família',
    topic: 'sequenciais',
    difficulty: 'facil',
    inputType: 'string',
    outputType: 'texto',
  },
  {
    theme: 'futebol',
    topic: 'repeticao',
    difficulty: 'medio',
    inputType: 'varios_numeros',
    outputType: 'numero',
  },
  {
    theme: 'astronomia',
    topic: 'strings',
    difficulty: 'facil',
    inputType: 'string',
    outputType: 'texto',
  },
  {
    theme: 'meio ambiente',
    topic: 'funcoes',
    difficulty: 'medio',
    inputType: 'inteiro',
    outputType: 'numero',
  },
  {
    theme: 'coleção de cartas',
    topic: 'dicionarios',
    difficulty: 'medio',
    inputType: 'string',
    outputType: 'numero',
  },
  {
    theme: 'animais',
    topic: 'recursao',
    difficulty: 'facil',
    inputType: 'inteiro',
    outputType: 'numero',
  },
  {
    theme: 'música',
    topic: 'condicionais',
    difficulty: 'medio',
    inputType: 'inteiro',
    outputType: 'booleano',
  },
];

const TOPIC_IDS = new Set(EXERCISE_TOPICS.map((item) => item.id));
const DIFFICULTY_IDS = new Set(EXERCISE_DIFFICULTIES.map((item) => item.id));
const INPUT_IDS = new Set(INPUT_TYPES.map((item) => item.id));
const OUTPUT_IDS = new Set(OUTPUT_TYPES.map((item) => item.id));

export function surpriseChoiceIsPlayable(choice) {
  if (!choice || !TOPIC_IDS.has(choice.topic)) return false;
  if (!DIFFICULTY_IDS.has(choice.difficulty)) return false;
  if (!INPUT_IDS.has(choice.inputType) || !OUTPUT_IDS.has(choice.outputType)) return false;
  if (choice.inputType === 'automatico' || choice.outputType === 'automatico') return false;
  const early = choice.topic === 'algoritmos' || choice.topic === 'variaveis' || choice.topic === 'sequenciais';
  if (early && choice.difficulty === 'dificil') return false;
  if (choice.topic === 'sequenciais' && choice.difficulty !== 'facil') return false;
  if (choice.topic === 'strings' && choice.inputType !== 'string') return false;
  if (choice.topic === 'listas' && choice.inputType !== 'lista') return false;
  if (choice.topic === 'recursao') {
    if (choice.inputType !== 'inteiro' || choice.outputType !== 'numero') return false;
    if (choice.difficulty === 'dificil') return false;
  }
  if (choice.topic === 'dicionarios' && choice.difficulty === 'facil') return false;
  return true;
}

export function drawMiraSurprise(random = Math.random) {
  const playable = MIRA_SURPRISES.filter(surpriseChoiceIsPlayable);
  const index = Math.min(playable.length - 1, Math.floor(random() * playable.length));
  return playable[index];
}
