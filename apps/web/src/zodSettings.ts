// When a schema is made, zod tries `new Function` to see whether it may build faster checks. Our Content-Security-Policy
// refuses that and the browser reports it, so it is switched off. main.tsx imports this file before all others.
import { z } from 'zod';

z.config({ jitless: true });
