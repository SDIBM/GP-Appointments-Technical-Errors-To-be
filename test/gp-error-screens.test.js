import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import NHSPrototypeKit from 'nhsuk-prototype-kit'
import config from '../app/config.js'
import sessionDataDefaults from '../app/data/session-data-defaults.js'
import filters from '../app/filters.js'
import locals from '../app/locals.js'
import routes from '../app/routes.js'
import { codes, groups, steps } from '../app/data/gp-error-screens.js'

let server
let base

before(async () => {
  process.env.PROXY = 'true'
  const prototype = await NHSPrototypeKit.init({
    serviceName: config.serviceName,
    viewsPath: ['app/views/', 'node_modules/nhsapp-frontend/dist/'],
    routes,
    locals,
    filters,
    sessionDataDefaults
  })
  server = prototype.app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
})

async function getScreen(path) {
  const response = await fetch(base + path)
  assert.equal(response.status, 200, path)
  return response.text()
}

function assertInOrder(html, ...parts) {
  let position = -1
  for (const part of parts) {
    const next = html.indexOf(part, position + 1)
    assert.ok(next > position, `Missing or out-of-order text: ${part}`)
    position = next
  }
}

test('Back links appear on the specified booking screens only', async () => {
  for (const code of Object.keys(codes)) {
    for (const step of Object.keys(steps)) {
      for (const query of (step === 'book' ? ['', '?olc=not-integrated'] : [''])) {
        const path = `/gp-errors/${step}/${code}${query}`
        const html = await getScreen(path)
        const hasBack = ['400', '500', '502', '504'].includes(code) && step === 'book'
        if (hasBack) {
          assertInOrder(html, '<a class="nhsuk-back-link nhsuk-link--no-underline" href="/gp-errors">Back</a>', '<h1')
        } else {
          assert.doesNotMatch(html, /class="nhsuk-back-link(?:\s|")/, path)
        }
      }
    }
  }
})

test('400 booking and cancellation state the outcome before recovery advice', async () => {
  for (const [step, outcome, action] of [
    ['book', 'Your appointment has not been booked.', 'book'],
    ['cancel', 'Your appointment has not been cancelled.', 'cancel']
  ]) {
    const html = await getScreen(`/gp-errors/${step}/400`)
    assertInOrder(html, outcome, 'This may be a temporary problem. You can try again later.', `If you need to ${action} an appointment now, contact your GP surgery.`, 'For technical support')
    assert.doesNotMatch(html, />\s*Try again\s*<\/button>/)
  }
})

test('400 available appointments shows the appropriate OLC variant', async () => {
  const index = await getScreen('/gp-errors')
  assert.match(index, /href="\/gp-errors\/slots\/400">With OLC/)
  assert.match(index, /href="\/gp-errors\/slots\/400\?olc=not-integrated">Without OLC/)

  for (const [suffix, hasCard] of [['', true], ['?olc=not-integrated', false]]) {
    const html = await getScreen(`/gp-errors/slots/400${suffix}`)
    const content = [
      'There is a problem showing available appointments',
      'This may be a temporary problem. You can try again later.',
      ...(hasCard ? ['Other ways to book an appointment', 'Request an appointment'] : []),
      'If you need to book an appointment now, contact your GP surgery.',
      'For urgent medical advice',
      '<a href="https://111.nhs.uk/">111 online</a> or call 111.',
      'For technical support',
      'error code <strong>4a</strong>'
    ]
    assertInOrder(html, ...content)
    if (!hasCard) assert.doesNotMatch(html, /Request an appointment|Other ways to book an appointment/)
    assert.doesNotMatch(html, /href="tel:111"|>\s*Try again\s*<\/button>/)
  }
})

test('500, 502 and 504 booking and cancellation show uncertain outcomes', async () => {
  for (const code of ['500', '502', '504']) {
    const book = await getScreen(`/gp-errors/book/${code}`)
    assertInOrder(book, '<p>Your appointment may not have been booked.</p>', '<p>Check your upcoming appointments before you try to book again.</p>', 'Manage appointments', 'Other ways to book an appointment', 'Request an appointment', 'If you need to book an appointment now, contact your GP surgery.')
    assert.doesNotMatch(book, /This may be a temporary problem/)
    assert.doesNotMatch(book, />\s*Try again\s*<\/button>/)

    const cancel = await getScreen(`/gp-errors/cancel/${code}`)
    assertInOrder(cancel, '<p>Your appointment may not have been cancelled.</p>', '<p>Check your upcoming appointments before you try to cancel again.</p>', 'Manage appointments', 'If you need to cancel an appointment now, contact your GP surgery.')
    assert.doesNotMatch(cancel, /This may be a temporary problem/)
    assert.doesNotMatch(cancel, />\s*Try again\s*<\/button>/)
  }
})

test('retry screens defer support until the follow-on screen', async () => {
  for (const [step, contact] of [['slots', 'If you need to book an appointment now'], ['view', 'If you need to check or cancel an appointment now']]) {
    for (const code of ['500', '502', '504']) {
      const first = await getScreen(`/gp-errors/${step}/${code}`)
      assert.match(first, /<p>This may be a temporary problem\.<\/p>/)
      assert.doesNotMatch(first, /You can try again later\./)
      assert.match(first, />\s*Try again\s*<\/button>/)
      assertInOrder(first, 'Try again', contact)
      assert.doesNotMatch(first, /For technical support/)
      const followOn = await getScreen(`/gp-errors/${step}/${code}/still`)
      assertInOrder(followOn, 'This may be a temporary problem. You can try again later.', contact, 'For technical support')
      assert.doesNotMatch(followOn, />\s*Try again\s*<\/button>/)
    }
  }
})

test('467 screens start with the temporary-problem message', async () => {
  for (const step of ['slots', 'book', 'cancel', 'view']) {
    for (const query of (['slots', 'book'].includes(step) ? ['', '?olc=not-integrated'] : [''])) {
      const html = await getScreen(`/gp-errors/${step}/467${query}`)
      assert.doesNotMatch(html, /We cannot connect to your GP surgery’s online services using the details we have for you\./)
      assertInOrder(html, `<h1 class="nhsuk-u-margin-bottom-5">There is a problem ${steps[step].doing}</h1>`, 'This may be a temporary problem. You can try again later.', 'contact your GP surgery.', 'For technical support')
    }
  }
})

test('support sections show the mapped service desk code', async () => {
  for (const [code, appCode] of [
    ['400', '4a'],
    ['500', '4k'],
    ['502', '4e/4t'],
    ['504', 'ze/zt'],
    ['467', 'n/a'],
    ['599', '3y']
  ]) {
    const first = await getScreen(`/gp-errors/book/${code}`)
    assert.ok(first.includes(`<strong>${appCode}</strong>`), code)
    assert.doesNotMatch(first, /3s4353/)
    if (['500', '502', '504', '599'].includes(code)) {
      const followOn = await getScreen(`/gp-errors/view/${code}/still`)
      assert.ok(followOn.includes(`<strong>${appCode}</strong>`), code)
    }
  }
})

test('all booking and available appointments screens show the request appointment card', async () => {
  for (const code of ['400', '467', '500', '502', '504']) {
    const suffixes = ['500', '502', '504'].includes(code) ? ['', '/still'] : ['']
    for (const suffix of suffixes) {
      for (const step of ['book', 'slots']) {
        const html = await getScreen(`/gp-errors/${step}/${code}${suffix}`)
        assertInOrder(html, 'Other ways to book an appointment', 'Request an appointment', 'For urgent medical advice')
        assert.equal((html.match(/Other ways to book an appointment/g) || []).length, 1)
        assert.equal((html.match(/Request an appointment/g) || []).length, 1)
      }
      for (const step of ['cancel', 'view']) {
        if (step === 'cancel' && suffix) continue
        const html = await getScreen(`/gp-errors/${step}/${code}${suffix}`)
        assert.doesNotMatch(html, /Other ways to book an appointment|Request an appointment/)
      }
    }
  }
})

test('cancellation screens match their design and have no retry or follow-on', async () => {
  for (const code of ['400', '500', '502', '504']) {
    const html = await getScreen(`/gp-errors/cancel/${code}`)
    assertInOrder(html, code === '400' ? 'Your appointment has not been cancelled.' : 'Your appointment may not have been cancelled.', 'Manage appointments', 'If you need to cancel an appointment now, contact your GP surgery.', 'For urgent medical advice')
    assert.doesNotMatch(html, />\s*Try again\s*<\/button>/)
    if (code === '504') assert.doesNotMatch(html, /For technical support/)
    else assert.match(html, /For technical support/)
    for (const [suffix, method] of [['still', 'GET'], ['retry', 'POST']]) {
      const response = await fetch(`${base}/gp-errors/cancel/${code}/${suffix}`, { method })
      assert.equal(response.status, 404, `${code}/${suffix}`)
    }
  }
})

test('OLC variants apply only to screens with an existing card and survive retry', async () => {
  const index = await getScreen('/gp-errors')
  for (const [code, data] of Object.entries(codes)) {
    for (const [step, info] of Object.entries(steps)) {
      if (data.steps && !data.steps.includes(step)) continue
      const suffixes = groups[data.group].retry && !info.writes ? ['', '/still'] : ['']
      for (const suffix of suffixes) {
        const path = `/gp-errors/${step}/${code}${suffix}`
        const withOlc = await getScreen(path)
        const withoutOlc = await getScreen(`${path}?olc=not-integrated`)
        const hasCard = withOlc.includes('Request an appointment')
        assert.doesNotMatch(withoutOlc, /Request an appointment|Other ways to book an appointment/, path)
        if (hasCard) {
          assertInOrder(withOlc, 'Other ways to book an appointment', 'Request an appointment', info.requestFollowUp, 'For urgent medical advice')
          assertInOrder(withoutOlc, info.requestFollowUp, 'For urgent medical advice')
          assert.ok(index.includes(`href="/gp-errors/${step}/${code}?olc=not-integrated"`), path)
        } else {
          assert.equal(withoutOlc.includes('Other ways to book an appointment'), false, path)
        }
        if (!suffix && groups[data.group].retry && !info.writes) {
          for (const html of [withOlc, withoutOlc]) {
            assert.match(html, /<p>This may be a temporary problem\.<\/p>/, path)
            assert.doesNotMatch(html, /You can try again later\./, path)
          }
          assert.ok(withoutOlc.includes(`/gp-errors/${step}/${code}/retry?olc=not-integrated`), path)
          const response = await fetch(`${base}/gp-errors/${step}/${code}/retry?olc=not-integrated`, { method: 'POST', redirect: 'manual' })
          assert.equal(response.headers.get('location'), `/gp-errors/${step}/${code}/still?olc=not-integrated`)
        }
      }
    }
  }
})

test('598 has no error screen', async () => {
  const index = await getScreen('/gp-errors')
  assert.doesNotMatch(index, /\/gp-errors\/(?:slots|book|cancel|view)\/598/)
  for (const step of ['slots', 'book', 'cancel', 'view']) {
    const response = await fetch(`${base}/gp-errors/${step}/598`)
    assert.equal(response.status, 404, step)
  }
})

test('599 check and manage offer one retry before logout and support', async () => {
  const index = await getScreen('/gp-errors')
  assert.doesNotMatch(index, /href="\/gp-errors\/view\/599\?olc=not-integrated"/)
  for (const [step, doing, contact, hasCard] of [
    ['slots', 'showing available appointments', 'If you need to book an appointment now, contact your GP surgery.', true],
    ['view', 'showing your appointments', 'If you need to check or cancel an appointment now, contact your GP surgery.', false]
  ]) {
    const first = await getScreen(`/gp-errors/${step}/599`)
    const card = hasCard ? ['Other ways to book an appointment', 'Request an appointment'] : []
    assertInOrder(first, `There is a problem ${doing}`, 'This may be a temporary problem.', 'Try again', ...card, contact, 'For urgent medical advice')
    if (!hasCard) assert.doesNotMatch(first, /Other ways to book an appointment|Request an appointment/)
    assert.doesNotMatch(first, /You can try again later\./)
    assert.doesNotMatch(first, /For technical support|Log out/)
    const firstWithoutOlc = await getScreen(`/gp-errors/${step}/599?olc=not-integrated`)
    assertInOrder(firstWithoutOlc, 'Try again', contact, 'For urgent medical advice')
    assert.doesNotMatch(firstWithoutOlc, /Other ways to book an appointment|Request an appointment/)
    const retry = await fetch(`${base}/gp-errors/${step}/599/retry`, { method: 'POST', redirect: 'manual' })
    assert.equal(retry.status, 302)
    assert.equal(retry.headers.get('location'), `/gp-errors/${step}/599/still`)
    const followOn = await getScreen(retry.headers.get('location'))
    assertInOrder(followOn, `There is still a problem ${doing}`, 'This may be a temporary problem.', 'You can try logging out and then logging in again.', 'Log out', ...card, contact, 'For urgent medical advice', 'For technical support', '<strong>3y</strong>')
    assert.doesNotMatch(followOn, /You can try again later\./)
    if (!hasCard) assert.doesNotMatch(followOn, /Other ways to book an appointment|Request an appointment/)
    const withoutOlc = await getScreen(`/gp-errors/${step}/599/still?olc=not-integrated`)
    assertInOrder(withoutOlc, 'You can try logging out and then logging in again.', 'Log out', contact)
    assert.doesNotMatch(followOn, />\s*Try again\s*<\/button>/)
  }
})

test('599 booking and cancellation offer logout without retrying', async () => {
  const book = await getScreen('/gp-errors/book/599')
  assertInOrder(book, 'Your appointment has not been booked.', 'You can try logging out and then logging in again.', 'Log out', 'Other ways to book an appointment', 'Request an appointment', 'If you need to book an appointment now, contact your GP surgery.', 'For urgent medical advice', 'For technical support', '<strong>3y</strong>')
  const bookWithoutOlc = await getScreen('/gp-errors/book/599?olc=not-integrated')
  assertInOrder(bookWithoutOlc, 'Your appointment has not been booked.', 'You can try logging out and then logging in again.', 'Log out')
  const cancel = await getScreen('/gp-errors/cancel/599')
  assertInOrder(cancel, 'Your appointment has not been cancelled.', 'This may be a temporary problem.', 'Log out and log back in, then try cancelling again.', 'Log out', 'If you need to cancel an appointment now, contact your GP surgery.', 'For urgent medical advice', 'For technical support', '<strong>3y</strong>')
  for (const html of [book, cancel]) {
    assert.doesNotMatch(html, />\s*Try again\s*<\/button>/)
    assert.doesNotMatch(html, /You can try again later\./)
    assert.doesNotMatch(html, /Your appointment may not have been/)
  }
  assert.doesNotMatch(cancel, /Other ways to book an appointment|Request an appointment/)
})

test('all screen titles omit GP and use lowercase app', async () => {
  for (const [code, data] of Object.entries(codes)) {
    for (const [step, info] of Object.entries(steps)) {
      if (data.steps && !data.steps.includes(step)) continue
      const suffixes = groups[data.group].retry && !info.writes ? ['', '/still'] : ['']
      for (const suffix of suffixes) {
        const html = await getScreen(`/gp-errors/${step}/${code}${suffix}`)
        const heading = `There is ${suffix ? 'still ' : ''}a problem ${info.doing}`
        assert.ok(html.includes(`<h1 class="nhsuk-u-margin-bottom-5">${heading}</h1>`), `${step}/${code}${suffix}`)
        assert.ok(html.includes(`<title>${heading} – NHS app</title>`), `${step}/${code}${suffix}`)
        assert.doesNotMatch(html, /NHS App|>App help</, `${step}/${code}${suffix}`)
        if ((groups[data.group].retry && !info.writes && !suffix) || code === '599') {
          assert.doesNotMatch(html, /You can try again later\./, `${step}/${code}${suffix}`)
        } else {
          assert.doesNotMatch(html, /This may be a temporary problem(?!\. You can try again later\.)/, `${step}/${code}${suffix}`)
        }
      }
    }
  }
})

test('urgent advice keeps 111 online linked and call 111 as plain text', async () => {
  for (const path of ['/gp-errors/book/400', '/gp-errors/slots/500', '/gp-errors/slots/500/still']) {
    const html = await getScreen(path)
    assert.match(html, /<a href="https:\/\/111\.nhs\.uk\/">111 online<\/a> or call 111\./)
    assert.doesNotMatch(html, /href="tel:111"/)
  }
})

test('web error screens also use lowercase app', async () => {
  const html = await getScreen('/gp-errors/slots/400?web=yes')
  assert.match(html, /app help/)
  assert.doesNotMatch(html, /NHS App|App help/)
})
