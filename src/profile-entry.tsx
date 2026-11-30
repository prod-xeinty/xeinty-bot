import { mountCatalog } from './public-profile'
mountCatalog(new URLSearchParams(window.location.search).get('u')?.toLowerCase() ?? '')
