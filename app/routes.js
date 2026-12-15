// External dependencies
import express from 'express'

// Local dependencies
import { steps, codes, groups, olcLink } from './data/gp-error-screens.js'

const router = express.Router()


// Show an individual message and mark it as read
router.get('/messages/:id', (req, res) => {
  const messageId = req.params.id
  const data = req.session.data
  const messages = data.messages || []
  const message = messages.find(message => message.id === messageId)

  message.read = true

  res.render('message', { message })
})

// Show switch back page
router.get('/family-and-carer-access/switch-back', (req, res) => {
  res.render('family-and-carer-access/switch-back')
})

// Show an individual family and carer access page
router.get('/family-and-carer-access/:nhsNumber', (req, res) => {
  const nhsNumber = req.params.nhsNumber
  const data = req.session.data
  const person = data.currentUser.familyAndCarerAccess.find(person => person.nhsNumber === nhsNumber)

  res.render('family-and-carer-access/switch', { person })
})

// Switch back to me
router.post('/family-and-carer-access/me/switch', (req, res) => {
  const data = req.session.data
  data.currentlyActingOnBehalfOfNhsNumber = null

  res.redirect('/')
})

// Switch to acting on behalf of a person
router.post('/family-and-carer-access/:nhsNumber/switch', (req, res) => {
  const nhsNumber = req.params.nhsNumber
  const data = req.session.data
  const person = data.currentUser.familyAndCarerAccess.find(person => person.nhsNumber === nhsNumber)

  data.currentlyActingOnBehalfOfNhsNumber = person.nhsNumber

  res.redirect('/')
})

// GP appointments error screens
router.get('/gp-errors', (req, res) => {
  res.render('gp-errors/index', { steps, codes })
})

// A code only has screens for the steps where it occurs
const hasScreen = (step, code) =>
  steps[step] && codes[code] && (!codes[code].steps || codes[code].steps.includes(step))

const noCancellationFollowOn = (step, code) =>
  step === 'cancel' && ['400', '500', '502', '504'].includes(code)

const renderError = (res, step, code, followOn, olcIntegrated = true) => {
  res.render('gp-errors/error', {
    step,
    errorCode: code,
    codeInfo: codes[code],
    stepInfo: steps[step],
    group: groups[codes[code].group],
    olcLink,
    followOn,
    olcIntegrated
  })
}

router.get('/gp-errors/:step/:code', (req, res, next) => {
  const { step, code } = req.params
  if (!hasScreen(step, code)) return next()
  renderError(res, step, code, false, req.query.olc !== 'not-integrated')
})

// "Try again" can only be used once, then the follow-on error screen is shown
router.post('/gp-errors/:step/:code/retry', (req, res, next) => {
  const { step, code } = req.params
  if (noCancellationFollowOn(step, code)) return next()
  const olcQuery = req.query.olc === 'not-integrated' ? '?olc=not-integrated' : ''
  res.redirect(`/gp-errors/${step}/${code}/still${olcQuery}`)
})

router.get('/gp-errors/:step/:code/still', (req, res, next) => {
  const { step, code } = req.params
  if (!hasScreen(step, code) || noCancellationFollowOn(step, code)) return next()
  renderError(res, step, code, true, req.query.olc !== 'not-integrated')
})

// Add your routes here - above the export default line

export default router
