import process from "node:process";
import postgres from "postgres";
import {
  developmentIngestionUrl,
  developmentPublicationUrl,
} from "./phac-development-target.js";
import {
  verifyDevelopmentIngestion,
  verifyDevelopmentPublication,
} from "./phac-development-credentials.js";
import { appendReviewedPhacRelease } from "./phac-development-publication.js";
import { recoverPhacRelease } from "./phac-ingestion.js";
import { digest, resourceDigests } from "./import.js";
import { readPhacProjectionBaseline } from "../scripts/snapshots/read-validated-phac-measles.js";
import {
  parseDevelopmentReviewCommand,
  planDevelopmentReview,
  buildArchivedReviewedRelease,
} from "./phac-development-review.js";

import { planPhacPromotion } from "./phac-promotion-plan.js";

const connect = (url) =>
  postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });
const readOnly = "isolation level repeatable read read only";
let publisher,
  archive,
  stage = "review-arguments";
try {
  const command = parseDevelopmentReviewCommand(process.argv.slice(2));
  if (
    command.task === "publish" &&
    command.review.reviewedOn > new Date().toISOString().slice(0, 10)
  )
    throw new Error("Review date cannot be in the future");
  stage = "development-target";
  const publicationUrl = developmentPublicationUrl(
    process.env.PHAC_DEVELOPMENT_PUBLICATION_URL,
  );
  const ingestionUrl =
    command.task === "publish"
      ? developmentIngestionUrl(process.env.PHAC_DEVELOPMENT_INGESTION_URL)
      : null;
  publisher = connect(publicationUrl);
  stage = "publication-plan";
  const promotionContext =
    command.task === "promotion-plan"
      ? await readPhacProjectionBaseline()
      : null;
  const plan = await publisher.begin(readOnly, async (sql) => {
    const current = await planDevelopmentReview(
      sql,
      await verifyDevelopmentPublication(sql),
    );
    return promotionContext
      ? planPhacPromotion(sql, current, promotionContext)
      : current;
  });
  if (command.task !== "publish") console.log(plan);
  else {
    stage = "reviewed-candidate";
    const { review, expectedReleaseId } = command;
    const replay =
      plan.status === "unchanged" && plan.candidateId === review.candidateId;
    if (
      review.candidateId === plan.baselineDigest ||
      review.candidateId !== plan.candidateId ||
      review.sourceDigest !== plan.sourceDigest ||
      (!replay && expectedReleaseId !== plan.expectedReleaseId)
    )
      throw new Error(
        "Review no longer matches accepted candidate or selected parent",
      );
    stage = "tracked-baseline";
    const context = await readPhacProjectionBaseline();
    archive = connect(ingestionUrl);
    stage = "archive-verification";
    await archive.begin(readOnly, async (sql) => {
      await verifyDevelopmentIngestion(sql);
      const rows = await sql`SELECT path,payload FROM public.map_snapshots`;
      const current = Object.fromEntries(
        rows.map(({ path, payload }) => [path, payload]),
      );
      if (
        digest(resourceDigests(current)) !==
        digest(resourceDigests(context.baseline.files))
      )
        throw new Error("Published development baseline differs");
    });
    stage = "accepted-release-recovery";
    const recovered = await recoverPhacRelease(archive, review.candidateId);
    // The pinned public baseline has no new projection and cannot be appended.
    // Replays of later reviewed releases are handled by the exact release ID.
    stage = "reviewed-projection";
    const release = buildArchivedReviewedRelease(recovered, context, review);
    stage = "private-ledger-append";
    const result = await appendReviewedPhacRelease(publisher, {
      release,
      expectedReleaseId,
    });
    console.log({
      ...result,
      candidateId: review.candidateId,
      sourceDigest: review.sourceDigest,
      privatePublicationPerformed: result.status === "accepted_development",
      publicPublicationPerformed: false,
    });
  }
} catch (error) {
  console.error(
    "Development review stopped at",
    stage,
    /^[0-9A-Z_]{1,32}$/.test(error?.code ?? "") ? error.code : "",
  );
  process.exitCode = 1;
} finally {
  if (archive) await archive.end({ timeout: 5 });
  if (publisher) await publisher.end({ timeout: 5 });
}
