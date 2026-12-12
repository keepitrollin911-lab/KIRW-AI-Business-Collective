// Sanitized, public, read-only snapshot for the approved KIRW cockpit.
// No secrets, owner data, order amounts, customer details, or job contents.
export const cockpitWorkspaces = Object.freeze([
  {id:"commander",label:"Production Commander",path:"/matrix-next/",status:"available"},
  {id:"automation",label:"Owner Automation Controls",path:"/automation/",status:"owner-authorization-required"},
  {id:"content",label:"Faceless Content Planning",path:"/content",status:"owner-authorization-required"},
  {id:"opportunities",label:"Opportunity Workspace",path:"/gold-rush",status:"available"}
]);
export function buildCockpitOverview({registeredAgents=0,queuedJobs=0}={}){
  const agents=Number.isInteger(registeredAgents)&&registeredAgents>=0?registeredAgents:0;
  const jobs=Number.isInteger(queuedJobs)&&queuedJobs>=0?queuedJobs:0;
  return {
    ok:true,
    source:"kirw-server",
    view:"owner-approved-kirw-cockpit",
    preview:true,
    serverOnline:true,
    agents:{registered:agents,active:null},
    jobs:{stored:jobs,running:null},
    aiMode:"local-template",
    freeOnly:true,
    dailyExternalBudgetUsd:0,
    externalAiCallsAllowed:false,
    publishingEnabled:false,
    paymentExecutionEnabled:false,
    automaticAccountConnections:false,
    approvalsRequired:true,
    revenueDataConnected:false,
    workspaceCatalog:cockpitWorkspaces
  };
}
