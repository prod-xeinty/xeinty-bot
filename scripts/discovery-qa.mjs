// Run with @electric-sql/pglite installed in a temporary directory, or locally.
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite')
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table producer_profiles(telegram_user_id bigint primary key,slug text,display_name text,published boolean);
create table beats(id uuid primary key, telegram_user_id bigint, title text,bpm text,musical_key text,tags text,
  created_at timestamptz default now(),is_loop_source boolean default false,profile_cover_public boolean default false,
  cover_path text, listed_on_profile boolean default true, profile_audio_public boolean default true,
  sold_exclusive boolean default false,audio_path text default 'test',telegram_source_message_id bigint);
grant select on beats,producer_profiles to service_role;
insert into producer_profiles values(2,'creator','Автор',true);
insert into beats(id,telegram_user_id,title,bpm,musical_key,tags)
values('00000000-0000-0000-0000-000000000001',2,'Example','140','F minor','dark');`)
await db.exec(
  await readFile(new URL('../supabase/migrations/20261212035451_music_discovery.sql', import.meta.url), 'utf8'),
)
await db.exec(
  await readFile(new URL('../supabase/migrations/20261212041908_discovery_activity.sql', import.meta.url), 'utf8'),
)
await db.exec(
  await readFile(new URL('../supabase/migrations/20261212050305_creator_follows.sql', import.meta.url), 'utf8'),
)
const subscription = async (actor, operation, target = 'creator') =>
  (await db.query('select creator_subscription($1,$2,$3) result', [actor, target, operation])).rows[0].result
const activity = async (actor, ids, event) =>
  (await db.query('select * from request_activity($1,$2,$3)', [actor, ids, event])).rows
const track = '00000000-0000-0000-0000-000000000001'
const write = async (actor, params) =>
  (await db.query("select discovery_write($1,'tester',$2) ok", [actor, params])).rows[0].ok
const read = async (actor, mode, extra = {}) =>
  (await db.query('select discovery_read($1,$2) item', [actor, { mode, ...extra }])).rows.map((r) => r.item)
await db.exec('set role anon')
await assert.rejects(subscription(1, 'list'), /permission denied/)
await assert.rejects(read(1, 'feed'), /permission denied/)
await db.exec('set role service_role')
assert.equal(
  await write(1, { op: 'create', kind: 'beat', title: 'Нужен бит', details: '', budget: '', refs: 'ref' }),
  true,
)
const [{ id: request, mine, owner_id }] = await read(1, 'mine')
assert.ok(mine && !owner_id)
assert.equal((await read(2, 'catalog')).length, 0)
assert.equal(Number((await activity(1, [request], 'view'))[0].views), 0)
await activity(2, [request], 'view')
assert.equal(Number((await activity(2, [request], 'view'))[0].views), 1)
assert.equal(Number((await activity(2, [request], 'like'))[0].likes), 1)
assert.equal(Number((await activity(2, [request], 'unlike'))[0].likes), 0)
const list = { op: 'list', kind: 'beat', refs: 'Metro Boomin', track }
assert.equal(await write(1, list), false)
assert.equal(await write(2, list), true)
assert.equal((await read(1, 'catalog', { query: 'metro dark', min: 135, max: 145, key: 'F minor' })).length, 1)
for (const filter of [{ max: 130 }, { key: 'C minor' }, { kind: 'loop' }, { query: 'metal' }])
  assert.equal((await read(1, 'catalog', filter)).length, 0)
const personal = () => read(1, 'catalog', { following: true })
assert.equal((await personal()).length, 0)
assert.equal((await subscription(2, 'follow')).following, false)
assert.equal((await subscription(1, 'follow')).count, 1)
assert.equal((await subscription(1, 'follow')).count, 1)
assert.equal((await subscription(3, 'list')).authors.length, 0)
assert.equal((await personal()).length, 1)
assert.equal((await read(1, 'catalog', { author: 'other' })).length, 0)
const send = { op: 'send', request, track }
assert.equal(await write(3, send), false)
assert.equal(await write(2, send), true)
assert.equal(await write(2, send), false)
assert.equal((await read(3, 'replies', { request })).length, 0)
assert.equal((await read(1, 'replies', { request })).length, 1)
assert.equal((await read(2, 'sent'))[0].total, 1)
assert.equal((await read(2, 'pick', { request })).length, 0)
assert.equal(await write(2, { op: 'close', request }), false)
assert.equal(await write(1, { op: 'close', request }), true)
assert.equal((await read(2, 'feed')).length, 0)
await db.exec('reset role; update beats set profile_audio_public=false')
assert.equal((await read(1, 'catalog')).length, 0)
assert.equal((await read(1, 'replies', { request })).length, 0)
await db.exec('update beats set profile_audio_public=true; update producer_profiles set published=false')
assert.equal((await read(1, 'catalog')).length, 0)
assert.equal((await personal()).length, 0)
assert.equal((await subscription(1, 'list')).authors.length, 0)
await db.exec('update producer_profiles set published=true; update beats set sold_exclusive=true')
assert.equal((await read(1, 'catalog')).length, 0)
assert.equal((await read(1, 'replies', { request })).length, 0)
assert.equal((await personal()).length, 0)
await subscription(1, 'unfollow')
await db.exec('update beats set sold_exclusive=false; set role service_role')
assert.equal(await write(2, { ...send, op: 'withdraw' }), true)
assert.equal(await write(2, send), false)
assert.equal(await write(2, { op: 'unlist', track }), true)
assert.equal((await read(1, 'catalog')).length, 0)
function sampleWav() {
  const sampleRate = 8000
  const dataSize = sampleRate * 2
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)
  return buffer
}
if (process.env.DISCOVERY_BROWSER) {
  const { chromium } = await import('playwright')
  const { createServer } = await import('vite')
  const { discovery } = await import('../supabase/functions/beats/discovery.ts')
  process.env.VITE_SUPABASE_URL = '/mock'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test'
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const rpc = async (name, { actor, handle, params, ids, event, operation, target }) => ({
      data:
        name === 'creator_subscription'
          ? await subscription(actor, operation, target)
          : name === 'request_activity'
            ? await activity(actor, ids, event)
            : name === 'discovery_read'
              ? await read(actor, params.mode, params)
              : (await db.query('select discovery_write($1,$2,$3) ok', [actor, handle, params])).rows[0].ok,
    })
    async function open(actor, width) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
      page.setDefaultTimeout(5000)
      page.on('pageerror', console.error)
      await page.addInitScript((id) => {
        window.Telegram = {
          WebApp: {
            initData: 'test',
            initDataUnsafe: { user: { id, username: 'user' + id, first_name: 'Demo' } },
            themeParams: {},
            ready() {},
            expand() {},
            setHeaderColor() {},
            setBackgroundColor() {},
          },
        }
      }, actor)
      await page.route('https://**', (route) => route.fulfill({ body: '' }))
      await page.route('**/mock/**', async (route) => {
        const req = route.request()
        if (req.url().includes('/public-audio'))
          return route.fulfill({ contentType: 'audio/wav', body: sampleWav() })
        if (req.method() !== 'POST') return route.fulfill({ body: '' })
        const body = req.postDataJSON()
        if (body.action !== 'discovery')
          return route.fulfill({ json: { beats: [], channels: [], suggestions: [] } })
        const { status, data } = await discovery({ rpc }, actor, body, 'user' + actor)
        await route.fulfill({ status, json: data })
      })
      await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
      const click = (name) => page.getByRole('button', { name, exact: true }).click()
      await click('Каталог')
      await click('Запросы')
      return { page, click }
    }
    const a = await open(1, 390)
    await a.click('Создать запрос')
    await a.page.locator('[name=title]').fill('Нужен бит для EP')
    await a.page.locator('[name=refs]').fill('Metro Boomin')
    await a.click('Опубликовать запрос')
    await a.page.getByText('Запрос опубликован').waitFor()
    const b = await open(2, 1280)
    await b.click('Нравится')
    await b.page.locator('.ds-stats button[aria-pressed=true]').waitFor()
    await b.click('Отправить бит')
    await b.click('Отправить @user1')
    await b.page.getByText('Отклик отправлен').waitFor()
    await a.click('Обновить список')
    const stats = a.page.locator('.ds-stats').first()
    await stats.locator('[title="Отклики"]').filter({ hasText: '1' }).waitFor()
    assert.equal(await stats.locator('.ds-view-count').textContent(), '1')
    assert.equal(await stats.locator('[title="Лайки"]').textContent(), '1')
    if (process.env.PREVIEW_DIR) await a.page.screenshot({ path: process.env.PREVIEW_DIR + '/feed.png' })
    await a.page.locator('article').first().getByText('Посмотреть отклики').click()
    await a.page.getByText('Написать @user2').waitFor()
    await a.click('Слушать — Example')
    await a.page.waitForFunction(() =>
      Array.from(document.querySelectorAll('audio')).some((el) => el.currentTime > 0),
    )
    assert(await a.page.locator('.audio-dock').isVisible())
    await a.click('Закрыть плеер')
    await b.click('К каталогу')
    await b.click('Мои работы')
    await b.click('Добавить в каталог')
    await b.page.locator('[name=refs]').fill('Metro Boomin')
    await b.click('Сохранить')
    await b.page.getByText('Каталог обновлён').waitFor()
    await a.page.locator('.discovery .back-link').click()
    await a.click('К каталогу')
    await a.page.getByRole('searchbox').fill('metro')
    await a.page.locator('.ds-song h3').filter({ hasText: 'Example' }).waitFor()
    await b.page.locator('.discovery .back-link').click()
    await b.page.locator('.ds-song').first().waitFor()
    const rail = b.page.locator('.desktop-rail')
    await rail.hover()
    await b.page.waitForFunction(() => document.querySelector('.desktop-rail').offsetWidth > 200)
    await b.page.mouse.move(650, 120)
    await b.page.waitForFunction(() => document.querySelector('.desktop-rail').offsetWidth < 100)
    {
      // Extra examples for the layout preview live only in this in-memory database.
      await db.exec(`reset role;
        update beats set title='NO SIGNAL';
        insert into beats(id,telegram_user_id,title,bpm,musical_key,tags) values
        ('00000000-0000-0000-0000-000000000002',2,'MIRAGE','125','D minor','ambient'),
        ('00000000-0000-0000-0000-000000000003',2,'Herald','170','G# minor','trap'),
        ('00000000-0000-0000-0000-000000000004',2,'After Hours','108','F minor','r&b'),
        ('00000000-0000-0000-0000-000000000005',2,'First Light','147','E minor','drill');
        insert into music_listings(beat_id,kind,refs) select id,
          case when title='MIRAGE' then 'loop' else 'beat' end,'' from beats where title<>'NO SIGNAL';
        set role service_role`)
      await a.page.getByRole('searchbox').fill('')
      await a.page.getByRole('searchbox').blur()
      await b.click('Обновить список')
      for (const { page } of [a, b]) await page.getByText('First Light').waitFor()
      if (process.env.PREVIEW_DIR) {
        await a.page.screenshot({ path: process.env.PREVIEW_DIR + '/catalog.png' })
        await b.page.screenshot({ path: process.env.PREVIEW_DIR + '/wide.png' })
      }
      await a.click('В избранное — Herald')
      await a.click('В избранное — MIRAGE')
      await a.page.locator('.author-name').first().click()
      await a.click('Подписаться')
      await a.page.getByText('✓ Подписан').waitFor()
      await a.click('Назад')
      await a.click('Подписки')
      await a.page.locator('.author-strip button').first().waitFor()
      await a.page.locator('.follow-date').first().waitFor()
      if (process.env.PREVIEW_DIR) await a.page.screenshot({ path: process.env.PREVIEW_DIR + '/following.png' })
      await a.page.locator('.author-strip button').first().click()
      await a.click('✓ Подписан')
      await a.click('Отписаться')
      await a.page.getByText('Подписаться', { exact: true }).waitFor()
      await a.click('Назад')
      await a.page.getByText('Пока нет новых работ').waitFor()
      await a.click('Все')
      await a.page.reload()
      await a.click('Каталог')
      await a.click('Избранное')
      await a.page.getByText('Избранное на этом устройстве · 2').waitFor()
      assert.deepEqual(await a.page.locator('.ds-song h3').allTextContents(), ['MIRAGE', 'Herald'])
      await a.click('Слушать — MIRAGE')
      const dock = a.page.locator('.audio-dock')
      await dock.getByText('Herald', { exact: true }).waitFor()
      assert(await dock.getByLabel('Следующий трек').isDisabled())
      await a.click('Повтор трека')
      await a.click('Предыдущий трек')
      await dock.getByText('MIRAGE', { exact: true }).waitFor()
      await a.page.waitForFunction(() => document.querySelector('audio').loop)
      if (process.env.PREVIEW_DIR) await a.page.screenshot({ path: process.env.PREVIEW_DIR + '/favorites.png' })
      await a.click('Запросы')
      await a.click('Следующий трек')
      await dock.getByText('Herald', { exact: true }).waitFor()
      await a.click('Закрыть плеер')
      await a.click('К каталогу')
      await a.click('Избранное')
      await a.click('В избранное — Herald')
      await a.page.getByText('Избранное на этом устройстве · 1').waitFor()
      await a.click('Все')
    }
    await a.page.setViewportSize({ width: 320, height: 740 })
    await a.page.evaluate(() => (document.documentElement.dataset.theme = 'light'))
    await a.click('Фильтры')
    await a.page.getByText('Тональность', { exact: true }).first().waitFor()
    if (process.env.PREVIEW_DIR) await a.page.screenshot({ path: process.env.PREVIEW_DIR + '/narrow.png' })
    for (const { page } of [a, b])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log('Browser passed')
  } finally {
    await browser.close()
    await server.close()
  }
}
await db.close()
console.log('Discovery checks passed')
