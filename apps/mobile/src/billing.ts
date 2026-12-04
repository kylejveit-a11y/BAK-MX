import {Platform} from 'react-native';
import Purchases,{type PurchasesPackage} from 'react-native-purchases';
import {api,supabase} from './api';
import {adSubscribed} from './adMeasure';
const key=Platform.OS==='ios'?process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY:process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
let initialized=false;
export async function identifyPurchaser(){if(!key)throw new Error('Store membership is not configured in this build.');const {data}=await supabase!.auth.getUser();if(!data.user)throw new Error('Sign in before accessing purchases.');if(!initialized){Purchases.configure({apiKey:key,appUserID:data.user.id});initialized=true;
  // Apple Search Ads: lets the purchase record say which ad (if any) the install came from. Apple's own token, no tracking prompt needed.
  if(Platform.OS==='ios')void Purchases.enableAdServicesAttributionTokenCollection().catch(()=>{});}else await Purchases.logIn(data.user.id);}
export async function offerings(){await identifyPurchaser();return (await Purchases.getOfferings()).current?.availablePackages??[];}
export async function purchase(p:PurchasesPackage){await identifyPurchaser();await Purchases.purchasePackage(p);if(p.product.subscriptionPeriod)adSubscribed();return api('/api/mobile/sync-entitlement','POST',{});}
export async function restore(){await identifyPurchaser();await Purchases.restorePurchases();return api('/api/mobile/sync-entitlement','POST',{});}
/** When the rider's store plan next renews (or ends), from the store's own record. Null when unknown or not a store plan. */
export async function planRenewal():Promise<string|null>{
 try{await identifyPurchaser();const info=await Purchases.getCustomerInfo();const active=Object.values(info.entitlements.active);const dates=active.map(e=>e.expirationDate).filter((d):d is string=>!!d).sort();return dates[0]??null;}
 catch{return null;}
}
