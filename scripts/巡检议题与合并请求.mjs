#!/usr/bin/env node
// 跨仓定时只读巡检；唯一写入为工作区 Issue #20 的一个托管评论。
import { pathToFileURL } from "node:url";
export const REPOS=["OrekiDawson/AD-Oreki-Edition-Android","OrekiDawson/AD-Oreki-Edition-Web","OrekiDawson/AD-Oreki-Wiki"];
export const MARK="<!-- oreki-pr-issue-watch-v1 -->";
const TRACKER="OrekiDawson/AD-Oreki-Edition-Workspace", NUMBER=20, STALE=2*3600000;
const clean=s=>String(s??"").replaceAll("|","\\|").replaceAll("\n"," ").slice(0,130);
const old=(value,ms,now)=>Number.isFinite(Date.parse(value??""))&&now-Date.parse(value)>=ms;

export function classify(pr,ci,review,now=Date.now()){
  if(pr.draft)return old(pr.updated_at,STALE,now)?"DRAFT STALE":"DRAFT";
  if(ci==="FAIL")return "CI FAIL";
  if(ci!=="PASS")return "CI "+ci;
  if(review==="NOT RUN")return "REVIEW PENDING";
  return "待复核/收口";
}
export function checkStatus(checks){
  const action=checks.filter(c=>c.app?.slug==="github-actions");
  const main=action.filter(c=>/源码持续集成|Web 持续集成|KB PR check/i.test(c.name??""));
  const use=main.length?main:action;
  if(!use.length)return "NOT RUN";
  if(use.some(c=>["failure","timed_out","action_required"].includes(c.conclusion)))return "FAIL";
  if(use.some(c=>c.status!=="completed"||!c.conclusion))return "PENDING";
  return use.every(c=>["success","neutral"].includes(c.conclusion))?"PASS":"BLOCKED";
}
export function render(rows,now=Date.now()){
  const lines=[MARK,"### 跨仓 Issues / PR 半小时巡检","",
    "只读 Android/Web/Wiki；状态变化才更新本评论。不自动派工、审查、合并、部署或产生付费模型调用。",
    "| 仓库 | PR | Draft | 停滞 Draft(≥2小时) | Issue | 超48小时未更新 Issue |",
    "| --- | ---: | ---: | ---: | ---: | ---: |"];
  for(const r of rows){
    const name=r.repo.split("/").at(-1);
    if(r.error){lines.push("| "+name+" | BLOCKED | ? | ? | ? | ? |");continue;}
    lines.push("| "+name+" | "+r.prs.length+" | "+r.prs.filter(p=>p.draft).length+" | "+
      r.prs.filter(p=>p.draft&&old(p.updated_at,STALE,now)).length+" | "+r.issues.length+
      " | "+r.issues.filter(i=>old(i.updated_at,48*3600000,now)).length+" |");
  }
  lines.push("","#### 未关闭 PR","","| PR | 状态 | CI | Review | GitHub 负责人 |","| --- | --- | --- | --- | --- |");
  for(const r of rows){
    if(r.error)continue;
    for(const p of [...r.prs].sort((a,b)=>a.number-b.number)){
      const d=r.details[p.number]??{ci:"NOT RUN",review:"NOT RUN"};
      const owner=(p.assignees??[]).map(a=>a.login).filter(Boolean).join(", ")||"未指派";
      lines.push("| ["+clean(p.title)+" #"+p.number+"](https://github.com/"+r.repo+"/pull/"+p.number+") | "+
        classify(p,d.ci,d.review,now)+" | "+d.ci+" | "+d.review+" | "+clean(owner)+" |");
    }
  }
  lines.push("","#### 高优先级或长期未更新 Issue","");
  let count=0;
  for(const r of rows){
    if(r.error)continue;
    for(const i of r.issues){
      const high=(i.labels??[]).some(l=>/^(P0|P1|priority[:/-]?high)$/i.test(typeof l==="string"?l:l.name??""));
      if(!high&&!old(i.updated_at,48*3600000,now))continue;
      lines.push("- ["+r.repo.split("/").at(-1)+" #"+i.number+"](https://github.com/"+r.repo+"/issues/"+i.number+") "+clean(i.title));
      if(++count>=25)break;
    }
    if(count>=25)break;
  }
  if(!count)lines.push("没有命中筛选条件的 Issue。");
  for(const r of rows)if(r.error)lines.push("- BLOCKED: "+r.repo+" "+clean(r.error));
  lines.push("","Lead 须按 [人工收口台账](https://github.com/"+TRACKER+"/issues/"+NUMBER+
    ") 核对 Owner、阻断、Review Threads 与下一动作。Kody skipped 不计项目额度，但不是 Review PASS。");
  return lines.join("\n");
}
async function api(path,method="GET",body){
  const token=process.env.GITHUB_TOKEN;
  if(!token)throw Error("缺少 GITHUB_TOKEN");
  const r=await fetch("https://api.github.com"+path,{method,headers:{
    Accept:"application/vnd.github+json",Authorization:"Bearer "+token,
    "X-GitHub-Api-Version":"2022-11-28","User-Agent":"oreki-pr-issue-watch",
    ...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)throw Error("GitHub API "+r.status+" "+path);
  return r.status===204?null:r.json();
}
async function paged(path){
  const all=[];
  for(let p=1;p<=10;p++){
    const part=await api(path+(path.includes("?")?"&":"?")+"per_page=100&page="+p);
    if(!Array.isArray(part))throw Error("GitHub 列表返回非数组");
    all.push(...part);
    if(part.length<100)return all;
  }
  throw Error("分页超过 1000 项，禁止将不完整结果写为 PASS");
}
async function scan(repo){
  try{
    const [prs,issues]=await Promise.all([paged("/repos/"+repo+"/pulls?state=open"),paged("/repos/"+repo+"/issues?state=open")]);
    const details={};
    for(let k=0;k<prs.length;k+=5)await Promise.all(prs.slice(k,k+5).map(async p=>{
      try{
        const [cs,reviews]=await Promise.all([
          api("/repos/"+repo+"/commits/"+p.head.sha+"/check-runs?per_page=100"),
          paged("/repos/"+repo+"/pulls/"+p.number+"/reviews")]);
        details[p.number]={
          ci:cs.total_count>cs.check_runs.length?"BLOCKED":checkStatus(cs.check_runs),
          review:reviews.length?"有 Review（需查线程）":"NOT RUN"};
      }catch(e){details[p.number]={ci:"BLOCKED",review:"未核验"};console.error(repo+"#"+p.number+": "+e.message);}
    }));
    return {repo,prs,issues:issues.filter(i=>!i.pull_request),details};
  }catch(e){return {repo,error:e.message,prs:[],issues:[],details:{}};}
}
async function publish(body){
  const path="/repos/"+TRACKER+"/issues/"+NUMBER+"/comments";
  const existing=(await paged(path)).find(x=>String(x.body??"").startsWith(MARK));
  if(existing?.body===body){console.log("状态无变化，跳过评论更新");return;}
  if(existing)await api("/repos/"+TRACKER+"/issues/comments/"+existing.id,"PATCH",{body});
  else await api(path,"POST",{body});
  console.log("已更新 Issue #20 的唯一托管评论");
}
export async function main(){
  const rows=await Promise.all(REPOS.map(scan));
  console.log("巡检时刻："+new Date().toISOString());
  for(const r of rows)console.log(r.repo+" PR="+r.prs.length+" Issue="+r.issues.length+(r.error?" BLOCKED "+r.error:""));
  await publish(render(rows));
  if(rows.some(r=>r.error))throw Error("有仓库巡检 BLOCKED");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
}
