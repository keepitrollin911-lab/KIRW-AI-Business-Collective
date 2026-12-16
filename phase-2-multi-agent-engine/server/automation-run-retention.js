export const RUN_HISTORY_LIMIT = 20;
export const isFactoryOutput = output => ["business","prompts"].includes(output?.artifacts?.format);
export const protectsFactoryDraft = run => run.outputs.some(isFactoryOutput);

export function runCapacity(runs) {
 const protectedRuns=runs.filter(protectsFactoryDraft).length;
 return {limit:RUN_HISTORY_LIMIT,protectedRuns,full:protectedRuns>=RUN_HISTORY_LIMIT};
}

// Runs are newest first. Only a non-Factory run can make room for a new run.
export function nextRunSlot(runs) {
 if(runs.length<RUN_HISTORY_LIMIT)return -1;
 const slot=runs.findLastIndex(run=>!protectsFactoryDraft(run));
 if(slot===-1)throw Error("Maximum 20 protected Product Factory runs reached. Existing drafts were kept; no new run was created.");
 return slot;
}
