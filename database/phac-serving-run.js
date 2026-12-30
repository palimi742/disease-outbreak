import process from "node:process";
import postgres from "postgres";
import {
  developmentPublicationUrl,
  validateDirectDevelopmentUrl,
} from "./phac-development-target.js";
import { verifyDevelopmentPublication } from "./phac-development-credentials.js";
import { planDevelopmentReview } from "./phac-development-review.js";
import { publicationSchema } from "./phac-development-publication.js";
import { buildPhacPromotionPlan } from "./phac-promotion-plan.js";
import { readPhacProjectionBaseline } from "../scripts/snapshots/read-validated-phac-measles.js";
import { publishPhacServing } from "./phac-serving.js";

const connect = (url) =>
  postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });
let ledger,
  serving,
  stage = "approval";
try {
  const [flag, approvedPromotionDigest, ...extra] = process.argv.slice(2);
  if (
    flag !== "--approve-first-production-release" ||
    !/^[a-f0-9]{64}$/.test(approvedPromotionDigest ?? "") ||
    extra.length
  )
    throw Error("Explicit review required");
  stage = "development-selection";
  const development = developmentPublicationUrl(
    process.env.PHAC_DEVELOPMENT_PUBLICATION_URL,
  );
  ledger = connect(development);
  const context = await readPhacProjectionBaseline();
  const { plan, selected } = await ledger.begin(
    "isolation level repeatable read read only",
    async (sql) => {
      const plan = await planDevelopmentReview(
        sql,
        await verifyDevelopmentPublication(sql),
      );
      const [selected] =
        await sql`SELECT * FROM ${sql(publicationSchema + ".reviewed_releases")} WHERE id=${plan.expectedReleaseId}`;
      const promotion = buildPhacPromotionPlan(plan, context, selected);
      if (
        promotion.status !== "promotion_review_required" ||
        promotion.promotionDigest !== approvedPromotionDigest
      )
        throw Error("Selection differs");
      return { plan, selected };
    },
  );
  stage = "production-target";
  const target = validateDirectDevelopmentUrl(
    process.env.PHAC_SERVING_URL,
    "phac_serving_writer",
    process.env.PHAC_SERVING_HOST_SHA256,
  );
  if (
    target.hostname === development.hostname ||
    !target.hostname.endsWith(".neon.tech") ||
    target.hostname.includes("-pooler.")
  )
    throw Error("Unexpected target");
  serving = connect(target);
  stage = "serving-transaction";
  console.log(
    await publishPhacServing(serving, {
      schema: "phac_serving",
      plan,
      context,
      selected,
      approvedPromotionDigest,
    }),
  );
} catch (error) {
  console.error(
    "PHAC promotion stopped at",
    stage,
    /^[A-Z0-9_]{1,32}$/.test(error?.code ?? "") ? error.code : "",
  );
  process.exitCode = 1;
} finally {
  await Promise.all(
    [ledger, serving].filter(Boolean).map((db) => db.end({ timeout: 5 })),
  );
}
