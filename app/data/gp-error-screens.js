// Content for the GP appointments technical error screens.
// Structure follows https://design-system.nhsapp.service.nhs.uk/patterns/error-page/
// All wording is DRAFT for UCD / content review.

// Journey steps. `doing` completes "There is a problem ..." and "There is still a problem ..."
export const steps = {
  slots: {
    label: 'Check available appointments',
    doing: 'showing available appointments',
    alternative: 'book an appointment',
    requestFollowUp: 'If you need to book an appointment now, contact your GP surgery.'
  },
  book: {
    label: 'Book appointment',
    doing: 'booking your appointment',
    alternative: 'book an appointment',
    olc: true,
    writes: true,
    notDone: 'Your appointment has not been booked.',
    unconfirmed: 'We could not confirm your booking.',
    outcomeUnknown: 'Your appointment may not have been booked.',
    checkBeforeRetry: 'Check your upcoming appointments before you try to book again.',
    requestFollowUp: 'If you need to book an appointment now, contact your GP surgery.',
  },
  cancel: {
    label: 'Cancel appointment',
    doing: 'cancelling your appointment',
    alternative: 'cancel your appointment',
    writes: true,
    notDone: 'Your appointment has not been cancelled.',
    unconfirmed: 'We could not confirm that your appointment was cancelled.',
    outcomeUnknown: 'Your appointment may not have been cancelled.',
    checkBeforeRetry: 'Check your upcoming appointments before you try to cancel again.',
    requestFollowUp: 'If you need to cancel an appointment now, contact your GP surgery.'
  },
  view: {
    label: 'Manage appointments',
    doing: 'showing your appointments',
    alternative: 'manage your appointments',
    requestFollowUp: 'If you need to check or cancel an appointment now, contact your GP surgery.'
  }
}

// Error groups decide the content pattern.
//   retry:  show "Try again" for check and manage journeys, then a follow-on screen
//   body:   additional context shown when there is no retry button
//   stepGuidance: show the step's confirmed failure message
//   checkOutcome: 'strong' when a booking or cancellation may have gone through
export const groups = {
  temporary: {
    retry: true,
    body: []
  },
  // Technical fault with the request. No retry; give another way to finish and a support route.
  request: {
    retry: false,
    body: [],
    stepGuidance: true,
    otherWays: true,
    support: true
  },
  // Timeouts and server errors: the GP system may have acted before the error
  outcomeUnknown: {
    retry: true,
    body: [],
    checkOutcome: 'strong'
  },
  session: {
    retry: true,
    body: [
      'We could not connect to your GP surgery’s online services.'
    ]
  },
  records: {
    retry: false,
    body: []
  }
}

// Technical errors in scope for the quick uplift track.
export const codes = {
  // `steps` limits a code to the journey steps where it occurs (all steps if omitted)
  400: { group: 'request', appCode: '4a', steps: ['slots', 'book', 'cancel', 'view'], note: 'Bad request. Live code shows the generic service unavailable screen at check and view.' },
  500: { group: 'outcomeUnknown', appCode: '4k', note: 'Internal server error (NHS App error code 4k).' },
  502: { group: 'outcomeUnknown', appCode: '4e/4t', note: 'Bad gateway (EMIS 4e, TPP 4t).' },
  504: { group: 'outcomeUnknown', appCode: 'ze/zt', note: 'Gateway timeout (EMIS ze, TPP zt).' },
  599: { group: 'session', appCode: '3y', note: 'GP session error; 3y is an example cause code.' },
  467: { group: 'records', appCode: 'n/a', note: 'Invalid patient ID from TPP / P9 session extension. No error code in the live app.' }
}

// Online consultation link is a placeholder
export const olcLink = '#'

export const urgentAdvice = true
