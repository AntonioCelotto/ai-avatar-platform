import {createServiceSheetPost} from '../../../lib/ethrasol-service-sheet-handler.js';
import {authenticateEthrasol} from '../../../lib/ethrasol-project.js';
import {portalScope} from '../../../lib/ethrasol-scope.js';
import {enforceRateLimit} from '../../../lib/rate-limit.js';
import {getAvatarClientBySlug,listUsageSummary,insertUsageEvent} from '../../../lib/supabase-server.js';
import {ETHRASOL_SLUG} from '../../../lib/ethrasol-catalog.js';
export const maxDuration=60;
export const POST=createServiceSheetPost({authenticateEthrasol,portalScope,enforceRateLimit,getAvatarClientBySlug,listUsageSummary,insertUsageEvent,ETHRASOL_SLUG});
