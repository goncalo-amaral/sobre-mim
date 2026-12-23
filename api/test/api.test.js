import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { createServices } from '../src/services/index.js';
import { auth, keySet, setup, token } from './helpers.js';

let env;
beforeEach(async () => {
  env = await setup();
});
afterEach(() => env.cleanup());

describe('autenticação e papel', () => {
  it('sem token → 401', async () => {
    const res = await request(env.app).get('/api/admin/me');
    expect(res.status).toBe(401);
  });

  it('token válido com o papel → 200', async () => {
    const res = await request(env.app)
      .get('/api/admin/me')
      .set(await auth());
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('goncalo');
  });

  it('sem o papel sobre-mim → 403', async () => {
    const res = await request(env.app)
      .get('/api/admin/me')
      .set(await auth({ realm_access: { roles: ['plano-alimentar'] } }));
    expect(res.status).toBe(403);
  });

  it('outro client (azp/aud) → 401', async () => {
    const res = await request(env.app)
      .get('/api/admin/me')
      .set(await auth({ azp: 'plano-alimentar-web' }));
    expect(res.status).toBe(401);
  });

  it('outro issuer → 401', async () => {
    const res = await request(env.app)
      .get('/api/admin/me')
      .set(await auth({}, { issuer: 'https://evil.test/realms/pessoal' }));
    expect(res.status).toBe(401);
  });

  it('expirado → 401', async () => {
    const res = await request(env.app)
      .get('/api/admin/me')
      .set(await auth({}, { exp: Math.floor(Date.now() / 1000) - 120 }));
    expect(res.status).toBe(401);
  });

  it('assinado por outra chave → 401', async () => {
    const { generateKeyPair } = await import('jose');
    const { privateKey } = await generateKeyPair('RS256');
    const res = await request(env.app)
      .get('/api/admin/me')
      .set({ Authorization: `Bearer ${await token({}, { key: privateKey })}` });
    expect(res.status).toBe(401);
  });

  it('token adulterado (alg none) → 401', async () => {
    const t = await token();
    const [, payload] = t.split('.');
    const forged = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${payload}.`;
    const res = await request(env.app)
      .get('/api/admin/me')
      .set({ Authorization: `Bearer ${forged}` });
    expect(res.status).toBe(401);
  });

  it('ALLOWED_SUB restringe ao utilizador', async () => {
    await env.cleanup();
    env = await setup({ allowedSub: ['user-1'] });
    expect(
      (
        await request(env.app)
          .get('/api/admin/me')
          .set(await auth())
      ).status,
    ).toBe(200);
    const other = await request(env.app)
      .get('/api/admin/me')
      .set(await auth({}, { sub: 'user-2' }));
    expect(other.status).toBe(403);
  });

  it('todas as escritas exigem autenticação', async () => {
    const calls = [
      ['put', '/api/admin/content/profile'],
      ['post', '/api/admin/publish'],
      ['post', '/api/admin/media'],
      ['delete', '/api/admin/media/aaaaaaaaaaaaaaaa'],
      ['post', '/api/admin/backup/import'],
      ['patch', '/api/admin/messages/aaaaaaaaaaaaaaaa'],
      ['post', '/api/admin/cv/pt'],
    ];
    for (const [method, url] of calls) {
      expect((await request(env.app)[method](url)).status, `${method} ${url}`).toBe(401);
    }
  });
});

describe('conteúdo', () => {
  it('valida no backend e devolve os erros', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/experience').set(h);
    const bad = structuredClone(body.draft);
    bad.items[0].start = '2020-13';
    bad.items[0].url = 'javascript:alert(1)';
    const res = await request(env.app)
      .put('/api/admin/content/experience')
      .set(h)
      .send({ version: body.version, draft: bad });
    expect(res.status).toBe(400);
    const paths = res.body.details.map((d) => d.path);
    expect(paths).toContain('items.0.start');
    expect(paths).toContain('items.0.url');
  });

  it('recusa campos desconhecidos', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    const res = await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, isAdmin: true } });
    expect(res.status).toBe(400);
  });

  it('versão antiga → 409', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    const ok = await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, name: 'A' } });
    expect(ok.status).toBe(200);
    const conflict = await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, name: 'B' } });
    expect(conflict.status).toBe(409);
    expect(conflict.body.currentVersion).toBe(ok.body.version);
  });

  it('domínio inexistente → 404', async () => {
    const res = await request(env.app)
      .get('/api/admin/content/..%2F..%2Fetc')
      .set(await auth());
    expect(res.status).toBe(404);
  });

  it('rascunho não aparece no site até publicar', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, name: 'Nome Rascunho' } })
      .expect(200);
    expect((await request(env.app).get('/')).text).not.toContain('Nome Rascunho');
    const pub = await request(env.app).post('/api/admin/publish').set(h);
    expect(pub.status).toBe(200);
    expect(pub.body.changed).toEqual(['profile']);
    expect((await request(env.app).get('/')).text).toContain('Nome Rascunho');
    expect((await request(env.app).get('/en/')).text).toContain('Nome Rascunho');
  });

  it('descartar repõe o publicado', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    const saved = await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, name: 'X' } });
    const res = await request(env.app)
      .post('/api/admin/content/profile/discard')
      .set(h)
      .send({ version: saved.body.version });
    expect(res.body.draft.name).toBe(body.published.name);
    expect(res.body.dirty).toBe(false);
  });

  it('regista as alterações na auditoria', async () => {
    const h = await auth();
    await request(env.app).post('/api/admin/publish').set(h).expect(200);
    await env.audit.flush();
    const res = await request(env.app).get('/api/admin/audit').set(h);
    expect(res.body[0]).toMatchObject({ action: 'publish', user: 'goncalo', sub: 'user-1' });
  });
});

describe('design e logótipos', () => {
  const png = () =>
    sharp({ create: { width: 300, height: 300, channels: 4, background: '#ffffff00' } })
      .png()
      .toBuffer();

  it('ficheiros de dados anteriores (sem design nem logótipos) continuam válidos', async () => {
    for (const name of ['settings', 'profile', 'experience', 'education', 'certifications']) {
      const file = path.join(env.dataDir, `${name}.json`);
      const data = JSON.parse(await fs.readFile(file, 'utf8'));
      for (const kind of ['draft', 'published']) {
        if (name === 'settings') {
          delete data[kind].design;
          delete data[kind].languages;
          delete data[kind].social.phone;
        } else if (name === 'profile') {
          delete data[kind].photoShape;
          delete data[kind].aboutAlign;
          delete data[kind].personal;
        } else for (const item of data[kind].items) delete item.logo;
      }
      await fs.writeFile(file, JSON.stringify(data));
    }
    await env.store.reload();
    const s = env.store.getContent('settings');
    expect(s.published.design).toEqual({ layout: 'classic', animations: true });
    expect(s.published.languages).toEqual(['en']);
    expect(s.published.cv.es).toEqual({ mode: 'generated', file: null });
    expect(s.dirty).toBe(false);
    expect(env.store.getContent('experience').draft.items[0].logo).toBeNull();
    const prof = env.store.getContent('profile');
    expect(prof.published.photoShape).toBe('auto');
    expect(prof.published.aboutAlign).toBe('justify');
    expect(prof.published.personal.birthDisplay).toBe('hidden');
    expect(s.published.social.phone).toBe('');
    expect(prof.dirty).toBe(false);
    await env.site.generate();
    expect((await request(env.app).get('/')).status).toBe(200);
  });

  it('guarda o design escolhido e recusa designs desconhecidos', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/settings').set(h);
    const bad = await request(env.app)
      .put('/api/admin/content/settings')
      .set(h)
      .send({
        version: body.version,
        draft: { ...body.draft, design: { layout: 'x', animations: true } },
      });
    expect(bad.status).toBe(400);
    const ok = await request(env.app)
      .put('/api/admin/content/settings')
      .set(h)
      .send({
        version: body.version,
        draft: { ...body.draft, design: { layout: 'bento', animations: false } },
      });
    expect(ok.status).toBe(200);
    expect(ok.body.draft.design).toEqual({ layout: 'bento', animations: false });
  });

  it('recortar uma imagem cria outra (com o recorte pedido) e valida o pedido', async () => {
    const h = await auth();
    const src = await sharp({
      create: { width: 400, height: 200, channels: 3, background: '#336699' },
    })
      .png()
      .toBuffer();
    const up = await request(env.app).post('/api/admin/media').set(h).attach('file', src, 'f.png');
    await request(env.app)
      .patch(`/api/admin/media/${up.body.id}`)
      .set(h)
      .send({ alt: { pt: 'Foto', en: 'Photo' } })
      .expect(200);
    const crop = await request(env.app)
      .post(`/api/admin/media/${up.body.id}/crop`)
      .set(h)
      .send({ x: 0.25, y: 0, width: 0.4, height: 1 });
    expect(crop.status).toBe(201);
    expect(crop.body.id).not.toBe(up.body.id);
    expect([crop.body.width, crop.body.height]).toEqual([160, 200]);
    expect(crop.body.alt).toEqual({ pt: 'Foto', en: 'Photo' });
    expect(crop.body.originalName).toBe('f - recorte');
    // O recorte sabe qual é a original, também num recorte de um recorte.
    expect(crop.body.source).toBe(up.body.id);
    const again = await request(env.app)
      .post(`/api/admin/media/${crop.body.id}/crop`)
      .set(h)
      .send({ x: 0, y: 0, width: 1, height: 0.5 });
    expect(again.body.source).toBe(up.body.id);
    const file = path.join(env.store.paths.media, `${crop.body.id}-160.webp`);
    expect((await sharp(file).metadata()).height).toBe(200);
    // A original continua na biblioteca.
    const list = await request(env.app).get('/api/admin/media').set(h);
    expect(list.body.map((m) => m.id)).toEqual(expect.arrayContaining([up.body.id, crop.body.id]));

    const send = (id, body) =>
      request(env.app).post(`/api/admin/media/${id}/crop`).set(h).send(body);
    expect((await send(up.body.id, { x: 0.8, y: 0, width: 0.5, height: 1 })).status).toBe(400);
    expect((await send(up.body.id, { x: 0, y: 0, width: 0.01, height: 0.01 })).status).toBe(400);
    expect((await send(up.body.id, { x: 0, y: 0, width: 1 })).status).toBe(400);
    expect((await send('0123456789abcdef', { x: 0, y: 0, width: 1, height: 1 })).status).toBe(404);
    expect((await request(env.app).post(`/api/admin/media/${up.body.id}/crop`)).status).toBe(401);

    // Recortes antigos (sem origem guardada) são ligados à original pelo nome.
    const mediaFile = env.store.paths.file('media');
    const old = JSON.parse(await fs.readFile(mediaFile, 'utf8'));
    for (const m of old.items) {
      delete m.source;
      if (m.id === up.body.id) m.createdAt = '2026-01-01T00:00:00.000Z';
    }
    await fs.writeFile(mediaFile, JSON.stringify(old));
    await env.store.reload();
    const find = (id) => env.store.getMedia().items.find((m) => m.id === id);
    expect(find(crop.body.id)).toMatchObject({ source: up.body.id });
    expect(find(again.body.id)).toMatchObject({ source: up.body.id });
    expect(find(up.body.id).source).toBeNull();

    // Apagar a original não estraga o recorte: só perde a ligação.
    await request(env.app).delete(`/api/admin/media/${up.body.id}`).set(h).expect(204);
    expect(find(crop.body.id)).toMatchObject({ source: null });
  });

  it('logótipo tem de existir e, em uso, não pode ser apagado', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/experience').set(h);
    const missing = structuredClone(body.draft);
    missing.items[0].logo = '0123456789abcdef';
    const bad = await request(env.app)
      .put('/api/admin/content/experience')
      .set(h)
      .send({ version: body.version, draft: missing });
    expect(bad.status).toBe(400);

    const up = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', await png(), 'logo.png');
    const draft = structuredClone(body.draft);
    draft.items[0].logo = up.body.id;
    await request(env.app)
      .put('/api/admin/content/experience')
      .set(h)
      .send({ version: body.version, draft })
      .expect(200);
    const del = await request(env.app).delete(`/api/admin/media/${up.body.id}`).set(h);
    expect(del.status).toBe(409);
    expect(del.body.usage).toEqual(['experience.draft']);
  });
});

describe('idiomas', () => {
  /** Muda as línguas ativas (e opcionalmente o perfil) e publica. */
  async function publishLangs(languages, profilePatch) {
    const h = await auth();
    const set = await request(env.app).get('/api/admin/content/settings').set(h);
    await request(env.app)
      .put('/api/admin/content/settings')
      .set(h)
      .send({ version: set.body.version, draft: { ...set.body.draft, languages } })
      .expect(200);
    if (profilePatch) {
      const prof = await request(env.app).get('/api/admin/content/profile').set(h);
      await request(env.app)
        .put('/api/admin/content/profile')
        .set(h)
        .send({ version: prof.body.version, draft: { ...prof.body.draft, ...profilePatch } })
        .expect(200);
    }
    await request(env.app).post('/api/admin/publish').set(h).expect(200);
  }

  it('por omissão: PT e EN, com hreflang e sitemap das duas', async () => {
    const home = await request(env.app).get('/');
    expect(home.text).toContain('hreflang="en"');
    expect(home.text).not.toContain('hreflang="es"');
    expect((await request(env.app).get('/en/')).status).toBe(200);
    expect((await request(env.app).get('/es/')).status).toBe(302);
  });

  it('desligar o EN: /en/ volta ao início (302), sem hreflang nem EN no sitemap', async () => {
    await publishLangs([]);
    const en = await request(env.app).get('/en/');
    expect(en.status).toBe(302);
    expect(en.headers.location).toBe('/');
    const home = await request(env.app).get('/');
    expect(home.status).toBe(200);
    expect(home.text).not.toContain('hreflang');
    const map = (await request(env.app).get('/sitemap.xml')).text;
    expect(map).not.toContain('/en/');
    expect(map).not.toContain('xhtml:link');
    // O 404 de um caminho EN, com o EN desligado, fica em PT.
    expect((await request(env.app).get('/en/nada').set('Accept', 'text/html')).text).toContain(
      'Página não encontrada',
    );
  });

  it('ligar o espanhol: página /es/ com lang, hreflang e textos em espanhol', async () => {
    await publishLangs(['en', 'es'], {
      headline: { pt: 'Título PT', en: 'Title EN', es: 'Título ES' },
    });
    const es = await request(env.app).get('/es/');
    expect(es.status).toBe(200);
    expect(es.text).toContain('<html lang="es"');
    expect(es.text).toContain('Título ES');
    expect(es.text).toContain('hreflang="es" href="https://goncaloamaral.pt/es/"');
    expect(es.text).toContain('og:locale" content="es_ES"');
    expect((await request(env.app).get('/es')).headers.location).toBe('/es/');
    expect((await request(env.app).get('/sitemap.xml')).text).toContain(
      '<loc>https://goncaloamaral.pt/es/</loc>',
    );
    expect((await request(env.app).get('/fr/')).status).toBe(302);
  });

  it('recusa línguas desconhecidas, repetidas ou o PT na lista', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/settings').set(h);
    for (const languages of [['xx'], ['en', 'en'], ['pt']]) {
      const res = await request(env.app)
        .put('/api/admin/content/settings')
        .set(h)
        .send({ version: body.version, draft: { ...body.draft, languages } });
      expect(res.status).toBe(400);
    }
  });

  it('textos por traduzir: só campos com PT, só itens visíveis', async () => {
    const { missingTranslations } = await import('@sm/shared/schema.js');
    const content = {
      profile: {
        name: 'X',
        headline: { pt: 'a', en: 'b' },
        about: { pt: 'c' },
        tagline: { pt: '' },
      },
      experience: {
        items: [
          { visible: true, role: { pt: 'r' } },
          { visible: false, role: { pt: 'oculto' } },
        ],
      },
    };
    expect(missingTranslations(content, 'en')).toBe(2);
    expect(missingTranslations(content, 'es')).toBe(3);
  });
});

describe('dados pessoais', () => {
  async function saveProfile(personal) {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    return request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({
        version: body.version,
        draft: { ...body.draft, personal: { ...body.draft.personal, ...personal } },
      });
  }

  it('valida a data de nascimento e exige-a para a mostrar', async () => {
    for (const birthDate of ['2023-02-30', '1990-13-01', '3000-01-01', '1990/01/01']) {
      expect((await saveProfile({ birthDate })).status).toBe(400);
    }
    expect((await saveProfile({ birthDate: '', birthDisplay: 'age' })).status).toBe(400);
    expect((await saveProfile({ birthDate: '1990-06-15', birthDisplay: 'age' })).status).toBe(200);
  });

  it('com "só a idade" a data não é publicada; com "a data" vai no JSON-LD', async () => {
    const { buildSiteModel } = await import('@sm/shared/content.js');
    const { ageOn } = await import('@sm/shared/format.js');
    expect(ageOn('1990-06-15', '2026-06-14')).toBe(35);
    expect(ageOn('1990-06-15', '2026-06-15')).toBe(36);

    const h = await auth();
    await saveProfile({
      birthDate: '1990-06-15',
      birthDisplay: 'age',
      fields: [
        {
          id: 'pf-1',
          label: { pt: 'Nacionalidade', en: 'Nationality' },
          value: { pt: 'Portuguesa', en: 'Portuguese' },
        },
      ],
    });
    await request(env.app).post('/api/admin/publish').set(h).expect(200);
    let html = (await request(env.app).get('/')).text;
    expect(html).not.toContain('1990-06-15');
    expect(html).toContain('"nationality":{"@type":"Country","name":"Portuguesa"}');
    const model = buildSiteModel(env.store.getAll('published'), []);
    expect(model.profile.personal.birthDate).toBeNull();
    expect(model.profile.personal.age).toBeGreaterThan(30);
    expect(JSON.stringify(model)).not.toContain('1990-06-15');
    expect(model.asOfDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await saveProfile({ birthDisplay: 'date' });
    await request(env.app).post('/api/admin/publish').set(h).expect(200);
    html = (await request(env.app).get('/')).text;
    expect(html).toContain('"birthDate":"1990-06-15"');
  });

  it('campos livres: atributo e valor obrigatórios em PT, ordem guardada e só nas línguas preenchidas', async () => {
    const { buildSiteModel } = await import('@sm/shared/content.js');
    const field = (id, label, value) => ({ id, label, value });
    const bad = await saveProfile({ fields: [field('a', { pt: 'Disponibilidade' }, { pt: '' })] });
    expect(bad.status).toBe(400);
    expect(bad.body.details[0].path).toBe('personal.fields.0.value.pt');
    const fields = [
      field('b', { pt: 'Disponibilidade', en: 'Availability' }, { pt: 'Imediata', en: 'Now' }),
      field('a', { pt: 'Carta de condução' }, { pt: 'Categoria B' }),
    ];
    const ok = await saveProfile({ fields });
    expect(ok.status).toBe(200);
    expect(ok.body.draft.personal.fields).toEqual(fields);
    const model = buildSiteModel(env.store.getAll('draft'), []);
    expect(model.profile.personal.fields.map((f) => f.id)).toEqual(['b', 'a']);
    // O PDF muda com os campos.
    const before = env.site.state().cv.pt;
    await request(env.app)
      .post('/api/admin/publish')
      .set(await auth())
      .expect(200);
    expect(env.site.state().cv.pt).not.toBe(before);
  });

  it('dados antigos: nacionalidade e carta de condução passam a campos livres, ou saem se vazias', async () => {
    const file = path.join(env.dataDir, 'profile.json');
    const data = JSON.parse(await fs.readFile(file, 'utf8'));
    delete data.draft.personal.fields;
    delete data.published.personal.fields;
    data.draft.personal.nationality = { pt: 'Portuguesa' };
    data.published.personal.nationality = { pt: 'Portuguesa' };
    data.draft.personal.drivingLicence = { pt: 'Categoria B', en: 'Category B' };
    data.published.personal.drivingLicence = { pt: '', en: '' };
    await fs.writeFile(file, JSON.stringify(data));
    await env.store.reload();
    const { draft, published } = env.store.getContent('profile');
    const nationality = {
      id: 'nacionalidade',
      label: { pt: 'Nacionalidade' },
      value: { pt: 'Portuguesa' },
    };
    expect(draft.personal.fields).toEqual([
      nationality,
      {
        id: 'carta-de-conducao',
        label: { pt: 'Carta de condução', en: 'Driving licence' },
        value: { pt: 'Categoria B', en: 'Category B' },
      },
    ]);
    expect(published.personal.fields).toEqual([nationality]);
    for (const personal of [draft.personal, published.personal]) {
      expect(personal).not.toHaveProperty('nationality');
      expect(personal).not.toHaveProperty('drivingLicence');
    }
  });

  it('telefone: formato validado e no JSON-LD', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/settings').set(h);
    const put = (phone) =>
      request(env.app)
        .put('/api/admin/content/settings')
        .set(h)
        .send({
          version: body.version,
          draft: { ...body.draft, social: { ...body.draft.social, phone } },
        });
    expect((await put('ligar-me')).status).toBe(400);
    expect((await put('+351 912 345 678')).status).toBe(200);
    await request(env.app).post('/api/admin/publish').set(h).expect(200);
    expect((await request(env.app).get('/')).text).toContain('"telephone":"+351 912 345 678"');
  });
});

describe('XSS no markdown', () => {
  it('HTML em bruto é escapado e links javascript: não são criados', async () => {
    const h = await auth();
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    const about = {
      pt: '<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1)) [ok](https://example.com)',
      en: 'ok',
    };
    await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, about } })
      .expect(200);
    const { renderMarkdown } = await import('@sm/shared/markdown.js');
    const html = renderMarkdown(about.pt);
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).not.toMatch(/href="javascript:/);
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});

describe('uploads de imagens', () => {
  const png = () =>
    sharp({ create: { width: 900, height: 600, channels: 3, background: '#336699' } })
      .png()
      .toBuffer();

  it('aceita PNG, gera WebP com nome do servidor e remove EXIF', async () => {
    const h = await auth();
    const jpeg = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: '#aa3300' },
    })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'segredo', Artist: 'GPS' } })
      .toBuffer();
    expect((await sharp(jpeg).metadata()).exif).toBeDefined();
    const res = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', jpeg, { filename: '../../evil name.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[a-f0-9]{16}$/);
    expect(res.body.widths).toEqual([320, 640, 1024, 1200]);
    const img = await request(env.app).get(`/media/${res.body.id}-640.webp`);
    expect(img.status).toBe(200);
    expect(img.headers['content-type']).toBe('image/webp');
    expect(img.headers['x-content-type-options']).toBe('nosniff');
    const meta = await sharp(img.body).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
  });

  it('nova versão = nome novo', async () => {
    const h = await auth();
    const a = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', await png(), 'a.png');
    const b = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', await png(), 'a.png');
    expect(a.body.id).not.toBe(b.body.id);
  });

  it('recusa SVG, HTML disfarçado e ficheiros que não são imagens', async () => {
    const h = await auth();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
    const html = Buffer.from('<!doctype html><script>alert(1)</script>');
    const gif = Buffer.from('R0lGODlhAQABAAAAACw=', 'base64');
    for (const [buf, name] of [
      [svg, 'x.svg'],
      [svg, 'x.png'],
      [html, 'x.jpg'],
      [gif, 'x.gif'],
    ]) {
      const res = await request(env.app)
        .post('/api/admin/media')
        .set(h)
        .attach('file', buf, { filename: name, contentType: 'image/png' });
      expect(res.status, name).toBe(415);
    }
  });

  it('JPEG truncado/corrompido → 415', async () => {
    const h = await auth();
    const jpeg = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#000' } })
      .jpeg()
      .toBuffer();
    const res = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', jpeg.subarray(0, 40), 'x.jpg');
    expect(res.status).toBe(415);
  });

  it('acima do tamanho máximo → 413', async () => {
    const h = await auth();
    const big = Buffer.alloc(11 * 1024 * 1024, 0);
    big.write('\x89PNG\r\n\x1a\n', 0, 'latin1');
    const res = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', big, 'big.png');
    expect(res.status).toBe(413);
  });

  it('não apaga imagens em uso', async () => {
    const h = await auth();
    const up = await request(env.app)
      .post('/api/admin/media')
      .set(h)
      .attach('file', await png(), 'p.png');
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, photo: up.body.id } })
      .expect(200);
    const del = await request(env.app).delete(`/api/admin/media/${up.body.id}`).set(h);
    expect(del.status).toBe(409);
    expect(del.body.usage).toEqual(['profile.draft']);
  });

  it('CV: só aceita PDF', async () => {
    const h = await auth();
    const bad = await request(env.app)
      .post('/api/admin/cv/pt')
      .set(h)
      .attach('file', Buffer.from('<html>'), 'cv.pdf');
    expect(bad.status).toBe(415);
    const ok = await request(env.app)
      .post('/api/admin/cv/pt')
      .set(h)
      .attach('file', Buffer.from('%PDF-1.4\n%%EOF'), 'cv.pdf');
    expect(ok.status).toBe(201);
    expect(ok.body.file).toMatch(/^cv-pt-[a-f0-9]{16}\.pdf$/);
  });
});

describe('path traversal', () => {
  it('não serve nada fora das pastas de media e gerados', async () => {
    for (const url of [
      '/media/..%2Fprofile.json',
      '/media/../profile.json',
      '/media/%2e%2e%2fprofile.json',
      '/cv/..%2F..%2Fprofile.json',
      '/cv/x-cv-pt-aaaaaaaaaaaa.pdf%00.json',
      '/..%2Fdata%2Fprofile.json',
      '/profile.json',
      '/messages.json',
      '/generated/pages/pt.html',
      '/history/profile',
    ]) {
      const res = await request(env.app).get(url);
      expect(res.status, url).toBe(404);
      expect(res.text).not.toContain('schemaVersion');
    }
  });

  it('ids de media e histórico são validados', async () => {
    const h = await auth();
    expect(
      (await request(env.app).delete('/api/admin/media/..%2F..%2Fprofile').set(h)).status,
    ).toBe(404);
    expect(
      (
        await request(env.app)
          .post('/api/admin/history/profile/..%2F..%2Fsettings/restore')
          .set(h)
          .send({ version: 1 })
      ).status,
    ).toBe(404);
    expect((await request(env.app).get('/api/admin/history/..%2Fmedia').set(h)).status).toBe(404);
  });
});

describe('contacto', () => {
  const valid = (over = {}) => ({
    name: 'Ana Silva',
    email: 'ana@example.com',
    message: 'Olá, gostava de falar sobre um projeto.',
    lang: 'pt',
    website: '',
    t: Date.now() - 10_000,
    ...over,
  });

  it('guarda a mensagem para o painel de administração', async () => {
    const res = await request(env.app).post('/api/public/contact').send(valid());
    expect(res.status).toBe(202);
    const list = await request(env.app)
      .get('/api/admin/messages')
      .set(await auth());
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ name: 'Ana Silva', read: false });
  });

  it('honeypot preenchido ou envio demasiado rápido: 202 mas não guarda', async () => {
    await request(env.app)
      .post('/api/public/contact')
      .send(valid({ website: 'http://spam' }))
      .expect(202);
    await request(env.app)
      .post('/api/public/contact')
      .send(valid({ t: Date.now() }))
      .expect(202);
    expect(env.store.getMessages().items).toHaveLength(0);
  });

  it('valida os campos', async () => {
    const res = await request(env.app)
      .post('/api/public/contact')
      .send(valid({ email: 'x' }));
    expect(res.status).toBe(400);
  });

  it('rate limit por IP → 429 (nunca 403)', async () => {
    const statuses = [];
    for (let i = 0; i < 7; i++) {
      const res = await request(env.app)
        .post('/api/public/contact')
        .set('X-Forwarded-For', '203.0.113.7')
        .send(valid());
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5)).toEqual([202, 202, 202, 202, 202]);
    expect(statuses.slice(5)).toEqual([429, 429]);
    // Outro IP (atrás do NPM) não é afetado.
    const other = await request(env.app)
      .post('/api/public/contact')
      .set('X-Forwarded-For', '203.0.113.8')
      .send(valid());
    expect(other.status).toBe(202);
  });

  it('ler, marcar como lida e apagar', async () => {
    const h = await auth();
    await request(env.app).post('/api/public/contact').send(valid());
    const [msg] = (await request(env.app).get('/api/admin/messages').set(h)).body;
    const read = await request(env.app)
      .patch(`/api/admin/messages/${msg.id}`)
      .set(h)
      .send({ read: true });
    expect(read.body.read).toBe(true);
    const dash = await request(env.app).get('/api/admin/dashboard').set(h);
    expect(dash.body.messages).toEqual({ total: 1, unread: 0 });
    await request(env.app).delete(`/api/admin/messages/${msg.id}`).set(h).expect(204);
    expect((await request(env.app).get('/api/admin/messages').set(h)).body).toEqual([]);
  });
});

describe('páginas públicas e cabeçalhos', () => {
  it('HTML com lang, canonical, hreflang e JSON-LD', async () => {
    const pt = await request(env.app).get('/');
    expect(pt.status).toBe(200);
    expect(pt.text).toContain('<html lang="pt-PT"');
    expect(pt.text).toContain('<link rel="canonical" href="https://goncaloamaral.pt/" />');
    expect(pt.text).toContain('hreflang="en" href="https://goncaloamaral.pt/en/"');
    expect(pt.text).toContain('"@type":"Person"');
    const en = await request(env.app).get('/en/');
    expect(en.text).toContain('<html lang="en"');
    expect(en.text).toContain('<link rel="canonical" href="https://goncaloamaral.pt/en/" />');
    expect((await request(env.app).get('/en')).headers.location).toBe('/en/');
  });

  it('o tema escolhido (cookie) vem já no HTML', async () => {
    const res = await request(env.app).get('/').set('Cookie', 'theme=dark');
    expect(res.text).toContain('<html data-theme="dark" lang="pt-PT"');
    const bad = await request(env.app).get('/').set('Cookie', 'theme="><script>');
    expect(bad.text).not.toContain('<script>"');
  });

  it('CSP do site sem Keycloak e sem unsafe-inline; HSTS nunca enviado', async () => {
    const res = await request(env.app).get('/');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('auth.example.test');
    expect(res.headers['strict-transport-security']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('CSP do painel de administração permite falar com o Keycloak', async () => {
    const res = await request(env.app).get('/admin');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain('connect-src');
    expect(csp).toContain('https://auth.example.test');
    expect(csp).toMatch(/script-src 'self'(;|$)/);
    // PWA: o painel pode registar o seu service worker; o site público não.
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("manifest-src 'self'");
    const pub = (await request(env.app).get('/')).headers['content-security-policy'];
    expect(pub).toContain("worker-src 'none'");
  });

  it('sitemap e robots', async () => {
    const sm = await request(env.app).get('/sitemap.xml');
    expect(sm.headers['content-type']).toContain('application/xml');
    expect(sm.text).toContain('<loc>https://goncaloamaral.pt/en/</loc>');
    const robots = await request(env.app).get('/robots.txt');
    expect(robots.text).toContain('Sitemap: https://goncaloamaral.pt/sitemap.xml');
    expect(robots.text).toContain('Disallow: /admin');
  });

  it('CV em PDF gerado nas duas línguas; nomes antigos redirecionam', async () => {
    const state = env.site.state();
    expect(state.cv.pt).toMatch(/-cv-pt-[a-f0-9]{12}\.pdf$/);
    const pdf = await request(env.app).get(`/cv/${state.cv.en}`).buffer(true);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    const old = await request(env.app).get('/cv/goncalo-amaral-cv-pt-000000000000.pdf');
    expect(old.status).toBe(302);
    expect(old.headers.location).toBe(`/cv/${state.cv.pt}`);
  });

  it('CV oculto numa língua: sem ficheiro; a outra mantém-se; volta a gerar', async () => {
    const h = await auth();
    const before = env.site.state().cv;
    const setMode = async (mode) => {
      const { body } = await request(env.app).get('/api/admin/content/settings').set(h);
      const draft = { ...body.draft, cv: { ...body.draft.cv, pt: { mode, file: null } } };
      await request(env.app)
        .put('/api/admin/content/settings')
        .set(h)
        .send({ version: body.version, draft })
        .expect(200);
      await request(env.app).post('/api/admin/publish').set(h).expect(200);
    };

    await setMode('hidden');
    expect(env.site.state().cv).toMatchObject({ pt: null, en: before.en });
    expect((await request(env.app).get(`/cv/${before.pt}`)).status).toBe(404);
    expect((await request(env.app).get(`/cv/${before.en}`)).status).toBe(200);

    await setMode('generated');
    expect((await request(env.app).get(`/cv/${before.pt}`)).status).toBe(200);
  });

  it('CV continua disponível depois de reiniciar sem mudanças (páginas reaproveitadas)', async () => {
    const before = env.site.state();
    const services = createServices({ config: env.config, store: env.store });
    await services.site.ensure();
    await services.status.load();
    const app = createApp({
      config: env.config,
      store: env.store,
      ...services,
      keySet,
      log: false,
    });
    expect(services.site.state()).toEqual(before);
    for (const name of Object.values(before.cv)) {
      expect((await request(app).get(`/cv/${name}`)).status).toBe(200);
    }
  });

  it('imagem OG gerada (1200×630)', async () => {
    const { og } = env.site.state();
    const res = await request(env.app).get(`/${og}`).buffer(true);
    expect(res.status).toBe(200);
    const meta = await sharp(res.body).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([1200, 630, 'jpeg']);
  });

  it('health', async () => {
    expect((await request(env.app).get('/api/health')).body).toEqual({ status: 'ok' });
  });
});

describe('site desligado', () => {
  const setOnline = async (online, version) =>
    request(env.app)
      .put('/api/admin/site-status')
      .set(await auth())
      .send({ online, version });

  it('por omissão está ligado; desligar exige login e a versão certa (409)', async () => {
    expect((await request(env.app).put('/api/admin/site-status').send({})).status).toBe(401);
    const st = await request(env.app)
      .get('/api/admin/site-status')
      .set(await auth());
    expect(st.body).toMatchObject({ online: true, version: 0 });
    expect((await setOnline(false, 7)).status).toBe(409);
    expect((await setOnline('não', 0)).status).toBe(400);
    const off = await setOnline(false, 0);
    expect(off.body).toMatchObject({ online: false, version: 1 });
    // Fica guardado: sobrevive a um reinício.
    await env.status.load();
    expect(env.status.isOnline()).toBe(false);
  });

  it('páginas, media, CV, OG, sitemap, robots e contacto → 503 (nunca 403/404)', async () => {
    const { cv, og } = env.site.state();
    await setOnline(false, 0);
    for (const url of [
      '/',
      '/en/',
      '/en',
      '/sitemap.xml',
      '/robots.txt',
      `/cv/${cv.pt}`,
      `/${og}`,
      '/media/0123456789abcdef-640.webp',
      '/nao-existe',
      '/MEDIA/0123456789abcdef-640.webp',
    ]) {
      const res = await request(env.app).get(url);
      expect(res.status, url).toBe(503);
      expect(res.headers['retry-after']).toBe('3600');
      expect(res.headers['cache-control']).toBe('no-store');
    }
    const page = await request(env.app).get('/en/');
    expect(page.text).toContain('Site temporarily unavailable');
    expect(page.text).toContain('noindex');
    for (const url of ['/api/public/contact', '/api/public/Contact', '/api/public/contact/']) {
      const res = await request(env.app).post(url).send({});
      expect(res.status, url).toBe(503);
    }
  });

  it('o painel de administração, a API e o health continuam; media do painel de administração passa', async () => {
    await setOnline(false, 0);
    expect((await request(env.app).get('/api/health')).status).toBe(200);
    expect((await request(env.app).get('/api/public/config')).status).toBe(200);
    expect((await request(env.app).get('/favicon.ico')).status).not.toBe(503);
    expect(
      (
        await request(env.app)
          .get('/api/admin/content')
          .set(await auth())
      ).status,
    ).toBe(200);
    const { cv } = env.site.state();
    const fromAdmin = await request(env.app)
      .get(`/cv/${cv.pt}`)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Referer', 'https://goncaloamaral.pt/admin/configuracoes');
    expect(fromAdmin.status).toBe(200);
    const fromSite = await request(env.app)
      .get(`/cv/${cv.pt}`)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Referer', 'https://goncaloamaral.pt/');
    expect(fromSite.status).toBe(503);
  });

  it('voltar a ligar repõe tudo', async () => {
    await setOnline(false, 0);
    await setOnline(true, 1);
    expect((await request(env.app).get('/')).status).toBe(200);
    expect((await request(env.app).get('/nao-existe')).status).toBe(404);
  });
});
