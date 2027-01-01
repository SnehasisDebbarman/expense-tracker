import {Platform,PermissionsAndroid} from 'react-native';
import {requireOptionalNativeModule} from 'expo';
import type {RecordKind} from './finance';
export type AutoSmsStatus={supported:boolean; permissionGranted:boolean;enabled:boolean;pendingCount:number};
export type PendingSms={id:string;date:string;amount:number;kind:RecordKind;notes:string;payment:string;dateEstimated:boolean;detectedAt:number};
const unavailable:AutoSmsStatus={supported:false,permissionGranted:false,enabled:false,pendingCount:0};
const native=Platform.OS==='android'?requireOptionalNativeModule<{
 status():Promise<AutoSmsStatus>;
 pending():Promise<string>;
 setEnabled(value:boolean):Promise<void>;
 acknowledge(id:string):Promise<void>;
}>('ExpenseAutoSms'):null;
export async function autoSmsStatus():Promise<AutoSmsStatus>{return native?native.status():unavailable;}
export async function enableAutoSms():Promise<boolean>{
 if(!native||!(await native.status()).supported)return false;
 const permission=PermissionsAndroid.PERMISSIONS.RECEIVE_SMS;
 const granted=await PermissionsAndroid.check(permission)||await PermissionsAndroid.request(permission)===PermissionsAndroid.RESULTS.GRANTED;
 if(!granted)return false;
 await native.setEnabled(true);return (await native.status()).enabled;
}
export async function disableAutoSms(){await native?.setEnabled(false);}
export async function pendingAutoSms():Promise<PendingSms[]>{
 if(!native)return [];
 const result:unknown=JSON.parse(await native.pending());
 if(!Array.isArray(result))return [];
 return result.filter((x):x is PendingSms=>typeof x==='object'&&x!==null&&typeof x.id==='string'&&typeof x.amount==='number'&&Number.isFinite(x.amount)&&x.amount>0&&(x.kind==='expense'||x.kind==='income')&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&typeof x.notes==='string'&&typeof x.payment==='string'&&typeof x.detectedAt==='number');
}
export async function acknowledgeAutoSms(id:string){
 if(!native)throw new Error('SMS detector not available');
 await native.acknowledge(id);
}
