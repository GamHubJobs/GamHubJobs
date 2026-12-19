/* The website's interview practice: questions built from a job, ways to answer, and scoring.
   Everything here is rule-based and runs on the person's own device (see site-code.js). */
//#site interview-prep-data.js: IP_LEVELS, IP_TRAITS, IP_GUIDES
//#site interview-prep.js: IP_STOP, IP_PHRASES, ipTerms, ipSplitTopLevel, IP_YEARS_RE, IP_ELIGIBILITY, ipParseRequirements, ipParseResponsibilities, ipYears, IP_WORDS, IP_EXAMPLE_TERMS, IP_RESULT_TERMS, ipLevel, ipGenericCompanyName, ipShort, ipLowerFirst, ipBuildPlan
//#site interview-prep.js: ipOrder, ipSelectQuestions, ipSnapshot, ipHasTerm, ipFound, ipCoverage, IP_CRITERIA, IP_BANDS, ipBand, IP_WORDLISTS, ipEvaluate, IP_CRITERION_GUIDE, IP_TYPE_LABEL, ipFmtTime, ipTimerStage, ipWordCount, ipFinaliseSession
//#site interview-answer-methods.js: IAM_METHODS, IAM_METHOD_NAME, iamJoin, iamCtx, iamHash, iamShuffle, iamSamples, iamOptions, iamBuilderSteps

// What the copied functions look up on the website. Here it is the one job being practised.
let current = null;
let company = null;
let ipPlanCache = {};
const ipFindJob = () => current;
const ipFindCompany = () => company;
const ipJobIsClosed = (job) => !job.open;

/** Reads a job from the API as the website's code expects it. */
export function jobPlan(job, employer = null) {
  company = employer; ipPlanCache = {};
  current = { ...job, id: job.slug, company: job.companyName, companyId: employer ? employer.slug : '' };
  return ipBuildPlan(current);
}
export { IAM_METHODS, IAM_METHOD_NAME, IP_CRITERIA, IP_CRITERION_GUIDE, IP_GUIDES, IP_LEVELS, IP_TYPE_LABEL,
  iamBuilderSteps, iamCtx, iamOptions, iamSamples, ipBand, ipCoverage, ipEvaluate, ipFinaliseSession, ipFmtTime, ipSelectQuestions, ipShort, ipSnapshot, ipTimerStage, ipWordCount };
