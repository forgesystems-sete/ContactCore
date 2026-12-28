import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyImportWithStrategy,
  computeCompleteness,
  createContact,
  filterAndSortContacts,
  findDuplicateClusters,
  formatPhoneSmart,
  mergeContacts,
  parseContactsFromText,
  serializeContactsToCsv,
  serializeContactsToJson,
  serializeContactsToVCard,
  validateContactInput,
} from './contactEngine';

test('formatPhoneSmart formats Brazilian mobile and landline numbers', () => {
  assert.equal(formatPhoneSmart('11987654321'), '(11) 98765-4321');
  assert.equal(formatPhoneSmart('1134567890'), '(11) 3456-7890');
  assert.equal(formatPhoneSmart('+5511987654321'), '+55 (11) 98765-4321');
  assert.equal(formatPhoneSmart(''), '');
});

test('validateContactInput rejects missing name and malformed email', () => {
  const errors = validateContactInput({ fullName: '  ', email: 'invalido', phone: '12' });
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.phone);

  const validErrors = validateContactInput({
    fullName: 'Ana Souza',
    email: 'ana@empresa.com.br',
    phone: '11999998888',
  });
  assert.equal(Object.keys(validErrors).length, 0);
});

test('parseContactsFromText handles ContactCore JSON envelope and round-trips cleanly', () => {
  const contact = createContact({
    fullName: 'Carlos Mendes',
    phone: '21988887777',
    email: 'Carlos@Studio.com',
    company: 'Studio Mendes',
    tags: ['vip', 'cliente'],
    favorite: true,
  });

  const json = serializeContactsToJson([contact]);
  const parsed = parseContactsFromText(json, 'backup.json');
  assert.equal(parsed.detectedFormat, 'contactcore_json');
  assert.equal(parsed.contacts.length, 1);
  assert.equal(parsed.contacts[0].email, 'carlos@studio.com');
  assert.equal(parsed.contacts[0].phone, '(21) 98888-7777');
  assert.equal(parsed.contacts[0].favorite, true);
  assert.deepEqual(parsed.contacts[0].tags, ['vip', 'cliente']);
});

test('parseContactsFromText handles Portuguese generic JSON keys', () => {
  const genericJson = JSON.stringify([
    {
      nome: 'Mariana Costa',
      celular: '31977776666',
      email: 'mariana@exemplo.br',
      empresa: 'Costa Engenharia',
      cargo: 'Diretora',
      grupo: 'Trabalho',
      observacoes: 'Conhecida no evento',
    },
  ]);

  const parsed = parseContactsFromText(genericJson, 'agenda_drive.json', 'google_drive');
  assert.equal(parsed.detectedFormat, 'generic_json');
  assert.equal(parsed.contacts.length, 1);
  assert.equal(parsed.contacts[0].fullName, 'Mariana Costa');
  assert.equal(parsed.contacts[0].phone, '(31) 97777-6666');
  assert.equal(parsed.contacts[0].company, 'Costa Engenharia');
  assert.equal(parsed.contacts[0].source, 'google_drive');
});

test('parseContactsFromText handles semicolon CSV and vCard formats', () => {
  const csv = 'nome;telefone;email;empresa\nPedro Lima;11912345678;pedro@lima.br;Lima Tech';
  const csvResult = parseContactsFromText(csv, 'contatos.csv');
  assert.equal(csvResult.detectedFormat, 'csv');
  assert.equal(csvResult.contacts.length, 1);
  assert.equal(csvResult.contacts[0].fullName, 'Pedro Lima');

  const vcard = serializeContactsToVCard(csvResult.contacts);
  const vcfResult = parseContactsFromText(vcard, 'contatos.vcf');
  assert.equal(vcfResult.detectedFormat, 'vcard');
  assert.equal(vcfResult.contacts.length, 1);
  assert.equal(vcfResult.contacts[0].email, 'pedro@lima.br');

  const csvOut = serializeContactsToCsv(csvResult.contacts);
  assert.ok(csvOut.includes('Pedro Lima'));
});

test('parseContactsFromText throws user-friendly error on invalid JSON', () => {
  assert.throws(() => parseContactsFromText('{broken json', 'contatos.json'), /JSON inválido/);
});

test('findDuplicateClusters and mergeContacts combine duplicate records without data loss', () => {
  const a = createContact({
    fullName: 'Lucas Almeida',
    phone: '11988881111',
    email: 'lucas@almeida.com',
    company: 'Almeida Labs',
    tags: ['produto'],
  });
  const b = createContact({
    fullName: 'Lucas Almeida',
    phone: '11977772222',
    email: 'lucas@almeida.com',
    notes: 'Telefone alternativo',
    tags: ['parceiro'],
    favorite: true,
  });

  const clusters = findDuplicateClusters([a, b]);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].reason, 'email');

  const merged = mergeContacts(a, b);
  assert.equal(merged.phone, '(11) 98888-1111');
  assert.equal(merged.secondaryPhone, '(11) 97777-2222');
  assert.equal(merged.favorite, true);
  assert.ok(merged.tags.includes('produto') && merged.tags.includes('parceiro'));
  assert.ok(merged.notes.includes('Telefone alternativo'));
});

test('applyImportWithStrategy supports skip, merge, and keep_both', () => {
  const base = createContact({ fullName: 'Bianca Rocha', email: 'bianca@rocha.br', phone: '11955554444' });
  const dup = createContact({ fullName: 'Bianca Rocha', email: 'bianca@rocha.br', company: 'Rocha SA' });
  const fresh = createContact({ fullName: 'Rafael Dias', email: 'rafael@dias.br' });

  const skippedRes = applyImportWithStrategy([base], [dup, fresh], 'skip');
  assert.equal(skippedRes.added, 1);
  assert.equal(skippedRes.skipped, 1);
  assert.equal(skippedRes.next.length, 2);

  const mergedRes = applyImportWithStrategy([base], [dup, fresh], 'merge');
  assert.equal(mergedRes.added, 1);
  assert.equal(mergedRes.merged, 1);
  const updatedBianca = mergedRes.next.find((c) => c.email === 'bianca@rocha.br');
  assert.equal(updatedBianca?.company, 'Rocha SA');

  const keepBothRes = applyImportWithStrategy([base], [dup], 'keep_both');
  assert.equal(keepBothRes.next.length, 2);
});

test('filterAndSortContacts and computeCompleteness work accurately', () => {
  const complete = createContact({
    fullName: 'Beatriz Alves',
    phone: '11911112222',
    email: 'bea@alves.com',
    company: 'Alves Co',
    jobTitle: 'CEO',
    address: 'São Paulo',
    notes: 'Contato principal',
    favorite: true,
    group: 'Clientes',
  });
  const incomplete = createContact({ fullName: 'André Silva', group: 'Pessoal' });

  assert.equal(computeCompleteness(complete).percent, 100);
  assert.ok(computeCompleteness(incomplete).missing.includes('Telefone'));

  const favs = filterAndSortContacts([complete, incomplete], {
    query: '',
    filter: 'favorites',
    sortBy: 'name_asc',
  });
  assert.equal(favs.length, 1);
  assert.equal(favs[0].fullName, 'Beatriz Alves');

  const searchByDigits = filterAndSortContacts([complete, incomplete], {
    query: '11112222',
    filter: 'all',
    sortBy: 'name_asc',
  });
  assert.equal(searchByDigits.length, 1);
  assert.equal(searchByDigits[0].fullName, 'Beatriz Alves');
});
