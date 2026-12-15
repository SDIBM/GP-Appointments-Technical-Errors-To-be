# NHS App prototype: GP appointments error screens

Prototype of the uplifted GP appointments error screens and negative endpoints, built on the
[NHS App prototype](https://design-system.nhsapp.service.nhs.uk/get-started/nhsapp-prototype/)
(NHS prototype kit + `nhsapp-frontend`).

## Run it

Requires Node 22.16+ (see `.nvmrc`).

```
npm install
npm start
```

Then open http://localhost:3000/gp-errors

## Where things are

| What | Where |
| --- | --- |
| Screen index (all codes x journey steps) | `/gp-errors` |
| Content: steps, error groups, codes | `app/data/gp-error-screens.js` |
| Error screen template | `app/views/gp-errors/error.html` |
| Saved completed screens | `app/views/gp-errors/To-Be-ErrorScreens/` |
| Routes (`/gp-errors/:step/:code`, retry, follow-on) | `app/routes.js` |

Steps: `slots`, `book`, `cancel`, `view`. Technical errors: 400, 500, 502, 504, 599, 467.
The 400 screens cover checking, booking, cancelling and managing appointments.
Booking screens for 400, 500, 502 and 504 have a Back link to the screen index;
the booking and cancellation journeys are not part of this prototype.
Screens with a Request an appointment card have OLC and no-OLC versions, selectable
from the index. The OLC choice is retained when retrying.
598 starts an on-demand GP session and has no error screen; a failed connection leads to 599.

The saved screens are PNG snapshots named by code, journey and OLC availability:
`checkAppt` means checking available appointments and `manage` means managing existing
appointments. Files containing `-still-` show follow-on screens for journeys with a
Try again button; booking and cancellation have no retry. Files ending in `-no-OLC`
show screens without the Request an appointment card.
The Manage appointments and Request an appointment cards, and the 599 Log out button,
use placeholder links. The 599 service desk code `3y` is an example; the actual code
depends on the cause. Support codes for 502 and 504 show both supplier variants; `n/a`
marks codes not provided.

## Guidance used

- [NHS App error screens](https://design-system.nhsapp.service.nhs.uk/patterns/error-page/)
- [NHS App components](https://design-system.nhsapp.service.nhs.uk/components/)
- [GOV.UK: There is a problem with the service](https://design-system.service.gov.uk/patterns/problem-with-the-service-pages/)
- [NHS prototype kit guides](https://prototype-kit.service-manual.nhs.uk/guides)

All content is draft for UCD and content review.

The `upstream` git remote is the NHSDigital template, so you can pull kit updates with `git pull upstream main`.
