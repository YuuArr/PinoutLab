import { describe, expect, test } from 'vitest';
import { MemoryInputs } from '../../src/sim/inputs';
import type { SimEvent } from '../../src/sim/protocol';
import { WebHost, parseHttpUrl } from '../../src/sim/webServer';

function setup(online = true) {
  const inputs = new MemoryInputs();
  const events: SimEvent[] = [];
  const web = new WebHost(inputs, (e) => events.push(e), () => online);
  return { inputs, events, web };
}

describe('WebHost: web server tiruan di board', () => {
  test('permintaan diarahkan ke handler sesuai path dan metode, argumen terbaca', () => {
    const { inputs, events, web } = setup();
    const root = web.route('/', 'ANY');
    const led = web.route('/led', 'GET');
    web.begin('192.168.1.50');
    expect(events).toContainEqual({ t: 'web', ip: '192.168.1.50' });
    inputs.pushHttp({ id: 7, method: 'GET', path: '/led', args: [['state', 'on']] });
    expect(web.next()).toBe(led);
    expect(web.arg('state')).toBe('on');
    expect(web.arg('x')).toBeUndefined();
    expect(web.argCount()).toBe(1);
    expect(web.argAt(0)).toEqual(['state', 'on']);
    expect(web.uri()).toBe('/led');
    web.send(200, 'text/plain', 'LED nyala');
    web.done();
    expect(events.at(-1)).toEqual({ t: 'http', id: 7, status: 200, type: 'text/plain', body: 'LED nyala' });
    expect(web.next()).toBe(-1);
    inputs.pushHttp({ id: 8, method: 'POST', path: '/', args: [] });
    expect(web.next()).toBe(root);
  });

  test('path tak dikenal: onNotFound bila ada, kalau tidak 404 otomatis', () => {
    const { inputs, events, web } = setup();
    web.route('/', 'GET');
    web.begin('192.168.1.50');
    inputs.pushHttp({ id: 1, method: 'GET', path: '/tidak-ada', args: [] });
    expect(web.next()).toBe(-1);
    expect(events.at(-1)).toMatchObject({ t: 'http', id: 1, status: 404 });
    const nf = web.notFound();
    inputs.pushHttp({ id: 2, method: 'POST', path: '/', args: [] });
    expect(web.next()).toBe(nf);
  });

  test('handler yang lupa server.send() dijawab 500 dengan petunjuk; header Location ikut terkirim', () => {
    const { inputs, events, web } = setup();
    const h = web.route('/x', 'ANY');
    web.begin('192.168.1.50');
    inputs.pushHttp({ id: 3, method: 'GET', path: '/x', args: [] });
    expect(web.next()).toBe(h);
    web.done();
    expect(events.at(-1)).toMatchObject({ t: 'http', id: 3, status: 500 });
    expect((events.at(-1) as { body: string }).body).toContain('server.send()');
    inputs.pushHttp({ id: 4, method: 'GET', path: '/x', args: [] });
    web.next();
    web.header('Location', '/');
    web.send(303, 'text/plain', '');
    web.done();
    expect(events.at(-1)).toEqual({ t: 'http', id: 4, status: 303, type: 'text/plain', body: '', location: '/' });
  });

  test('tanpa WiFi atau sebelum begin(), permintaan menunggu', () => {
    const offline = setup(false);
    offline.web.route('/', 'ANY');
    offline.web.begin('192.168.1.50');
    offline.inputs.pushHttp({ id: 1, method: 'GET', path: '/', args: [] });
    expect(offline.web.next()).toBe(-1);
    const early = setup();
    early.web.route('/', 'ANY');
    early.inputs.pushHttp({ id: 1, method: 'GET', path: '/', args: [] });
    expect(early.web.next()).toBe(-1);
  });
});

describe('parseHttpUrl: alamat dari browser HP', () => {
  test('memisahkan path dan argumen query yang didekode', () => {
    expect(parseHttpUrl('/led?state=on&nama=Budi%20S&x=a+b')).toEqual({ path: '/led', args: [['state', 'on'], ['nama', 'Budi S'], ['x', 'a b']] });
    expect(parseHttpUrl('http://192.168.1.50/')).toEqual({ path: '/', args: [] });
    expect(parseHttpUrl('slider?v=10')).toEqual({ path: '/slider', args: [['v', '10']] });
  });
});
