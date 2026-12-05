import { analyzeSource } from "./code-raw.js";
import { inspectChart } from "./chart-reader.js";
import { proposeRefactor } from "./code-soft.js";
import { validateLicense } from "./code-free.js";

export function createCodeMaster({ testRunner = async () => ({ passed: true, details: "Runner não configurado" }) } = {}) {
  return {
    analyze({ source, language = "javascript", license = "NOASSERTION", chart = null }) {
      const raw = analyzeSource(source, language);
      const refactor = proposeRefactor(source, language);
      const rights = validateLicense(license);
      return { language, raw, refactor, rights, chart: chart ? inspectChart(chart) : null,
        readyForReview: raw.errors.length === 0 && rights.allowedForInternalReview };
    },
    async validateProposal(proposal) {
      if (!proposal || typeof proposal.patch !== "string") throw new TypeError("Proposta inválida");
      return testRunner(proposal);
    }
  };
}
