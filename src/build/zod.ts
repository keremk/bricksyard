import { z } from 'zod/v4'

// The site's security policy forbids eval. Without this, zod tests for it on
// every page load and the browser logs a violation. Set it before any schema.
z.config({jitless:true})
export { z }
