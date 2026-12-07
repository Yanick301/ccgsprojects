import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canManageAdmin,
  canValidateEcritures,
  canWriteEcritures,
  createSessionToken,
  hashPassword,
  isAccountExpired,
  mapTypeComptabilite,
  profilAccepteRole,
  verifyPassword,
  verifySessionToken,
} from './auth';

test('hashPassword & verifyPassword utilisent un sel aléatoire et valident correctement', () => {
  const h1 = hashPassword('Compta2026!');
  const h2 = hashPassword('Compta2026!');
  assert.notEqual(h1, h2);
  assert.equal(verifyPassword('Compta2026!', h1), true);
  assert.equal(verifyPassword('MauvaisMotDePasse', h1), false);
  assert.equal(verifyPassword('', h1), false);
  assert.throws(() => hashPassword('123'));
});

test('createSessionToken & verifySessionToken détectent toute altération ou expiration', () => {
  const token = createSessionToken(
    { userId: 'u-1', email: 'admin@test.bj', profil: 'admin' },
    3600,
    'cle-secrete-de-test-suffisante'
  );
  const decoded = verifySessionToken(token, 'cle-secrete-de-test-suffisante');
  assert.ok(decoded);
  assert.equal(decoded.email, 'admin@test.bj');
  assert.equal(decoded.profil, 'admin');

  // Tamper test
  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered, 'cle-secrete-de-test-suffisante'), null);
  assert.equal(verifySessionToken(token, 'autre-cle'), null);

  // Expired token
  const expired = createSessionToken(
    { userId: 'u-1', email: 'admin@test.bj', profil: 'admin' },
    -10,
    'cle-secrete-de-test-suffisante'
  );
  assert.equal(verifySessionToken(expired, 'cle-secrete-de-test-suffisante'), null);
});

test('isAccountExpired & permissions par rôle respectent Administration, Collaboration et Inspection', () => {
  assert.equal(isAccountExpired(null, '2026-12-01'), false);
  assert.equal(isAccountExpired('2026-11-30', '2026-12-01'), true);
  assert.equal(isAccountExpired('2026-12-31', '2026-12-01'), false);

  assert.equal(canManageAdmin('admin'), true);
  assert.equal(canManageAdmin('valideur'), false);
  assert.equal(canValidateEcritures('valideur'), true);
  assert.equal(canValidateEcritures('saisie'), false);
  assert.equal(canWriteEcritures('saisie'), true);
  assert.equal(canWriteEcritures('inspection'), false);
  assert.equal(canWriteEcritures('lecture'), false);

  assert.equal(profilAccepteRole('admin', 'saisie'), false);
  assert.equal(profilAccepteRole('collab', 'saisie'), true);
  assert.equal(profilAccepteRole('inspection', 'inspection'), true);
});

test('mapTypeComptabilite associe correctement SYSCEBNL Associations, Projets et SYSCOHADA', () => {
  assert.deepEqual(mapTypeComptabilite('syscebnl-asso'), {
    type: 'association',
    referentiel: 'syscebnl',
    label: 'SYSCEBNL Associations',
  });
  assert.deepEqual(mapTypeComptabilite('syscebnl-projet'), {
    type: 'projet',
    referentiel: 'syscebnl',
    label: 'SYSCEBNL Projets',
  });
  assert.deepEqual(mapTypeComptabilite('syscohada'), {
    type: 'entreprise',
    referentiel: 'syscohada',
    label: 'SYSCOHADA Révisé',
  });
});
