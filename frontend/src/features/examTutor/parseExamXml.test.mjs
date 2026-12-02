import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseExamXml, tutorExercisePayload } from './parseExamXml.js';

const lista = readFileSync(new URL('./fixtures/lista-apc.xml', import.meta.url), 'utf8');

test('lista simples ignora gabarito e resposta', () => {
  const exam = parseExamXml(lista);
  assert.equal(exam.format, 'lista');
  assert.equal(exam.title, 'Lista ficticia de APC');
  assert.equal(exam.questions.length, 2);
  assert.equal(exam.questions[1].topic, 'condicionais');
  const dumped = JSON.stringify(exam);
  assert.equal(dumped.includes('print(int'), false);
  assert.equal(dumped.includes('iguais'), true);
  const payload = tutorExercisePayload(exam.questions[1]);
  assert.equal(payload.tema, 'condicionais');
  assert.equal(JSON.stringify(payload).includes('if a =='), false);
  assert.equal(tutorExercisePayload(exam.questions[0]), null);
});

test('moodle xml nao leva a alternativa correta', () => {
  const xml = `<?xml version="1.0"?>
<quiz>
  <question type="category"><category><text>$course$/top</text></category></question>
  <question type="shortanswer">
    <name><text>Soma</text></name>
    <questiontext format="html"><text><![CDATA[<p>Quanto e 2 + 2?</p><script>alert(1)</script>]]></text></questiontext>
    <answer fraction="100"><text>4</text></answer>
    <answer fraction="0"><text>5</text></answer>
  </question>
</quiz>`;
  const exam = parseExamXml(xml);
  assert.equal(exam.format, 'moodle');
  assert.equal(exam.questions.length, 1);
  assert.equal(exam.questions[0].statement.includes('alert'), false);
  assert.equal(exam.questions[0].statement.includes('Quanto e 2 + 2?'), true);
  assert.equal(JSON.stringify(exam).includes('>4<') || JSON.stringify(exam).includes('"4"'), false);
});

test('qti esconde a resposta correta', () => {
  const xml = `<?xml version="1.0"?>
<questestinterop>
  <assessmentItem identifier="item-3" title="Condicional">
    <responseDeclaration identifier="RESPONSE">
      <correctResponse><value>iguais</value></correctResponse>
    </responseDeclaration>
    <itemBody><p>Compare dois numeros.</p></itemBody>
  </assessmentItem>
</questestinterop>`;
  const exam = parseExamXml(xml);
  assert.equal(exam.format, 'qti');
  assert.equal(exam.questions[0].title, 'Condicional');
  assert.equal(exam.questions[0].statement.includes('Compare dois numeros.'), true);
  assert.equal(JSON.stringify(exam).includes('correctResponse'), false);
});

test('rejeita dtd, entidade e arquivo grande', () => {
  assert.throws(() => parseExamXml('<!DOCTYPE prova [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><prova/>'), /DTD/);
  assert.throws(() => parseExamXml('<prova>&segredo;</prova>'), /Entidades/);
  assert.throws(() => parseExamXml(`<nota>${'a'.repeat(520 * 1024)}</nota>`), /512 KB/);
  assert.throws(() => parseExamXml('<catalogo><item>oi</item></catalogo>'), /não reconhecido/);
});
