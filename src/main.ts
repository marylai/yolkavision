import './style.css'
import './show/show.css'
import { route } from './util'

// One site, four pages: the show on the TV, the show on a phone, and the
// Phone Lab (the feature test) for each.
const room = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase()

switch (route(location.search)) {
  case 'lab-host':
    void import('./lab/host').then((m) => m.startHost())
    break
  case 'lab-phone':
    void import('./lab/phone').then((m) => m.startPhone(room))
    break
  case 'show-phone':
    void import('./show/phone/phoneApp').then((m) => m.startShowPhone(room))
    break
  default:
    void import('./show/host/hostApp').then((m) => m.startShowHost())
}
