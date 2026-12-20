/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as audio from "../audio.js";
import type * as auth from "../auth.js";
import type * as functions from "../functions.js";
import type * as guideCache from "../guideCache.js";
import type * as http from "../http.js";
import type * as illustrationAnatomy from "../illustrationAnatomy.js";
import type * as illustrationGenerate from "../illustrationGenerate.js";
import type * as illustrationPipeline from "../illustrationPipeline.js";
import type * as illustrationUploads from "../illustrationUploads.js";
import type * as lib_allowlist from "../lib/allowlist.js";
import type * as lib_anatomyFlightRef from "../lib/anatomyFlightRef.js";
import type * as lib_anatomyImageUrl from "../lib/anatomyImageUrl.js";
import type * as lib_anatomyRef from "../lib/anatomyRef.js";
import type * as lib_audio from "../lib/audio.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_convexGatewayImage from "../lib/convexGatewayImage.js";
import type * as lib_copyPlan from "../lib/copyPlan.js";
import type * as lib_curation from "../lib/curation.js";
import type * as lib_deleteReplacedStorage from "../lib/deleteReplacedStorage.js";
import type * as lib_habitat from "../lib/habitat.js";
import type * as lib_illustration from "../lib/illustration.js";
import type * as lib_illustrationCustomId from "../lib/illustrationCustomId.js";
import type * as lib_illustrationPrompt from "../lib/illustrationPrompt.js";
import type * as lib_imageProcessing from "../lib/imageProcessing.js";
import type * as lib_loadSpecies from "../lib/loadSpecies.js";
import type * as lib_maskBits from "../lib/maskBits.js";
import type * as lib_maskValidator from "../lib/maskValidator.js";
import type * as lib_retireReplacedStorage from "../lib/retireReplacedStorage.js";
import type * as lib_seedPlan from "../lib/seedPlan.js";
import type * as lib_selectForGeneration from "../lib/selectForGeneration.js";
import type * as lib_slug from "../lib/slug.js";
import type * as lib_speciesCopyPrompt from "../lib/speciesCopyPrompt.js";
import type * as lib_zooSeedPlan from "../lib/zooSeedPlan.js";
import type * as species from "../species.js";
import type * as speciesCopy from "../speciesCopy.js";
import type * as storageGc from "../storageGc.js";
import type * as users from "../users.js";

import type { ComponentApi as AuthComponentApi } from "@convex-dev/auth/_generated/component";
import type { ComponentApi as AuthGithubComponentApi } from "@convex-dev/auth/components/github/_generated/component";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  audio: typeof audio;
  auth: typeof auth;
  functions: typeof functions;
  guideCache: typeof guideCache;
  http: typeof http;
  illustrationAnatomy: typeof illustrationAnatomy;
  illustrationGenerate: typeof illustrationGenerate;
  illustrationPipeline: typeof illustrationPipeline;
  illustrationUploads: typeof illustrationUploads;
  "lib/allowlist": typeof lib_allowlist;
  "lib/anatomyFlightRef": typeof lib_anatomyFlightRef;
  "lib/anatomyImageUrl": typeof lib_anatomyImageUrl;
  "lib/anatomyRef": typeof lib_anatomyRef;
  "lib/audio": typeof lib_audio;
  "lib/auth": typeof lib_auth;
  "lib/convexGatewayImage": typeof lib_convexGatewayImage;
  "lib/copyPlan": typeof lib_copyPlan;
  "lib/curation": typeof lib_curation;
  "lib/deleteReplacedStorage": typeof lib_deleteReplacedStorage;
  "lib/habitat": typeof lib_habitat;
  "lib/illustration": typeof lib_illustration;
  "lib/illustrationCustomId": typeof lib_illustrationCustomId;
  "lib/illustrationPrompt": typeof lib_illustrationPrompt;
  "lib/imageProcessing": typeof lib_imageProcessing;
  "lib/loadSpecies": typeof lib_loadSpecies;
  "lib/maskBits": typeof lib_maskBits;
  "lib/maskValidator": typeof lib_maskValidator;
  "lib/retireReplacedStorage": typeof lib_retireReplacedStorage;
  "lib/seedPlan": typeof lib_seedPlan;
  "lib/selectForGeneration": typeof lib_selectForGeneration;
  "lib/slug": typeof lib_slug;
  "lib/speciesCopyPrompt": typeof lib_speciesCopyPrompt;
  "lib/zooSeedPlan": typeof lib_zooSeedPlan;
  species: typeof species;
  speciesCopy: typeof speciesCopy;
  storageGc: typeof storageGc;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: AuthComponentApi<"auth">;
  authGithub: AuthGithubComponentApi<"authGithub">;
};
