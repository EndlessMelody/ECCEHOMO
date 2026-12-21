export type JSONValue = null | boolean | number | string | JSONValue[] | { [key:string]: JSONValue }
export type Dock = 'left'|'center'|'right'|'bottom'
export type Capability = 'narrative.read'|'navigation.focus'|'diagnostics.publish'|'jobs.run'|'proposals.create'|'settings.read'|'settings.write'|'theme.read'
export interface Command { id:string; title:string }
export interface View extends Command { dock:Dock }
export interface Manifest { id:string;name:string;version:string;apiVersion:1;activationEvents:string[];capabilities:Capability[];contributes:{commands:Command[];views:View[]};dependencies?:string[];optionalDependencies?:string[];jobs?:string[] }
export interface Location { node:string; field?:string }
export interface Finding extends Location { code:string;severity:'info'|'warning'|'error';message:string }
export interface RunIdentity { readonly moduleId:string;readonly projectId:string;readonly documentId:string;readonly contentVersion:number;readonly inputFingerprint:string;readonly runId:string }
export interface Snapshot { readonly projectId:string;readonly documentId:string;readonly contentVersion:number;readonly persistedRevision:number;readonly graph:Readonly<{[key:string]:JSONValue}>;readonly sidecars:Readonly<{[key:string]:JSONValue}>;readonly settings?:Readonly<{[key:string]:JSONValue}> }
export type Edit = {kind:'setLine';node:string;field:'speaker'|'text';value:string} | {kind:'connect';node:string;optionId?:string;target:string}
export interface Proposal { run:RunIdentity;title:string;edits:Edit[] }
export interface Disposable {dispose():void}
export interface ViewModel {text?:string;rows?:{label:string;detail?:string;node?:string;field?:string}[];actions?:{command:string;title:string}[]}
export interface ExtensionContext {
  snapshot():Snapshot
  selection():string|null
  focus(location:Location):void
  registerCommand(id:string,handler:()=>unknown|Promise<unknown>):Disposable
  registerView(id:string,render:()=>ViewModel|Promise<ViewModel>):Disposable
  on(event:'document.changed',listener:()=>void):Disposable
  publish(findings:Finding[],run:RunIdentity):void
  run(job:string,payload:JSONValue,options?:{onProgress?:(progress:number)=>void;timeout?:number;signal?:AbortSignal}):Promise<{run:RunIdentity;value:JSONValue}>
  propose(proposal:Proposal):unknown
  readonly settings:{get(key:string):JSONValue;set(key:string,value:JSONValue):void}
  readonly tokens:Readonly<Record<string,string>>
}
export const apiVersion:1
export const capabilities:readonly Capability[]
export const docks:readonly Dock[]
export class SDKError extends Error { constructor(code:string,message:string); readonly code:string }
export function checkedJSON(value:unknown):JSONValue
export function immutableJSON(value:unknown):JSONValue
export function canonicalJSON(value:unknown):string
export function fingerprint(value:unknown):string
export function validateManifest(value:unknown):Manifest
export function defineExtension(activate:(context:ExtensionContext)=>void|Disposable|Promise<void|Disposable>):typeof activate
export function serveJob(handler:(payload:JSONValue,progress:(progress:number)=>void)=>JSONValue|Promise<JSONValue>,endpoint?:unknown):Disposable
