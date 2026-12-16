const {chromium,srv,jwt,start}=require('./harness.cjs');
const OUT=process.argv[2];
const now=Date.now(), ago=m=>new Date(now-m*60000).toISOString();
const STORE={id:'s1',name:'Restaurante La Brasa',owner_id:'u-tienda',category:'Restaurante',store_type:'restaurant',status:'approved',disabled_modules:[],address:'Cra 30 #28-45, Marinilla',contact_phone:'3000000000',description:'Cocina colombiana casera',service_categories:{name:'Restaurante'},viewerRole:'owner',created_at:'2026-11-20T10:00:00Z',status:'approved'};
const CUST={full_name:'Andrés Gómez',phone:'3000000001',email:'andres@ejemplo.co'};
const ITEMS=[{id:'i1',quantity:2,price:28000,products:{name:'Bandeja paisa',image_url:null}},{id:'i2',quantity:2,price:9000,products:{name:'Limonada de coco',image_url:null}}];
const DRIVER={full_name:'Camilo Restrepo',phone:'3000000002'};
const ord=(id,status,min,extra={})=>({id,store_id:'s1',customer_id:'u-cliente',status,created_at:ago(min),total:80000,subtotal:74000,service_fee:2000,delivery_fee:4000,tax_amount:0,discount_amount:0,payment_method:'efectivo',delivery_address:'Cra 31 #27-10, barrio El Centro, Marinilla',notes:'Portería, torre 2',stores:{name:STORE.name,address:STORE.address,contact_phone:STORE.contact_phone},profiles:CUST,order_items:ITEMS,deliveries:null,...extra});
const DELIV=(status)=>({id:'d1',order_id:'c58d03fa-3333-4333-8333-000000000003',delivery_person_id:'u-domiciliario',status,pickup_address:STORE.address,delivery_address:'Cra 31 #27-10, barrio El Centro, Marinilla',delivery_coords:{lat:6.1755,lng:-75.3338},profiles:DRIVER});
const scene={
 pendiente:{orders:[ord('a3f9c2d1-1111-4111-8111-000000000001','Pendiente de pago en efectivo',2),ord('7be41d90-2222-4222-8222-000000000002','Pendiente de pago en efectivo',9,{profiles:{full_name:'Luisa Marín',phone:'3000000003'}})]},
 flujo:{orders:[ord('a3f9c2d1-1111-4111-8111-000000000001','Pendiente de pago en efectivo',2),ord('7be41d90-2222-4222-8222-000000000002','En preparación',14,{profiles:{full_name:'Luisa Marín',phone:'3000000003'}}),ord('c58d03fa-3333-4333-8333-000000000003','Listo para recogida',25,{profiles:{full_name:'Carlos Ruiz',phone:'3000000004'}})]},
};
function handler(role,esc,vars){return async(r)=>{const u=decodeURIComponent(r.request().url()),m=r.request().method();const acc=r.request().headers()['accept']||'';const obj=acc.includes('vnd.pgrst.object');
 const J=(b,s=200)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
 if(u.includes('/auth/v1/user'))return J({id:'u-'+role,aud:'authenticated',role:'authenticated',email:role+'@ejemplo.co',user_metadata:{role,full_name:role==='cliente'?'Andrés Gómez':'Demo'},app_metadata:{}});
 if(u.includes('/rest/v1/rpc/')){const f=u.split('/rpc/')[1].split('?')[0];
  if(f==='get_order_driver')return J([{full_name:'Camilo Restrepo',document_masked:'••••4521',plate:'ABC12D',vehicle_type:'moto',photo_jpeg:null}]);
  if(f==='get_order_customer_contact')return J([{phone:'3000000001'}]);
  if(f==='get_store_plan_info')return J([{plan_id:'basic',plan_name:'Básico',price_cop:0,commission_percent:10,max_team_members:2,team_count:1}]);
  if(f==='get_store_stats')return J([{total_sales:1240000,total_orders:18,completed_orders:15,active_products:12,platform_commission:124000,pending_orders:2}]);
  return J(null);}
 if(!u.includes('/rest/v1/'))return J([]);
 const t=u.split('/rest/v1/')[1].split('?')[0];const q=u.split('?')[1]||'';
 const out=(a)=>J(obj?(a[0]??null):a);
 if(t==='profiles'){if(q.includes('select=role'))return out([{role}]);return out([{id:'u-'+role,full_name:role==='cliente'?'Andrés Gómez':'Camilo Restrepo',phone:'3000000001',email:'andres@ejemplo.co',address:'Cra 31 #27-10, Marinilla',role}]);}
 if(t==='products')return out(vars.products||[]);
 if(t==='tourism_spots')return out(vars.spots||[]);
 if(t==='tourism_categories')return out(vars.tcats||[]);
 if(t==='stores')return out(vars.stores||[STORE]);
 if(t==='store_members')return out(role==='tienda'?[{role:'owner',stores:STORE}]:[]);
 if(t==='orders'){
   if(q.includes('customer_id=eq'))return out(vars.customerOrders||[]);
   if(q.includes('store_id=eq'))return out(vars.orders||[]);
   if(q.includes('status=in.'))return out(vars.available||[]);
   if(q.includes('id=eq'))return out([vars.confirm||ord('a3f9c2d1-1111-4111-8111-000000000001','Pendiente de pago en efectivo',0)]);
   return out([]);}
 if(t==='deliveries'){ if(q.includes('status=in.(Asignado'))return out(vars.inProgress||[]); if(q.includes('status=eq.Entregado'))return out(vars.history||[]); return out(vars.deliveries||[]);}
 if(t==='driver_declarations')return out([{id:'x'}]); if(t==='driver_photos')return out([{user_id:'u-domiciliario'}]);
 if(t==='delivery_payouts')return out(vars.payouts||[]);
 if(t==='transactions')return out(vars.transactions||[]);
 if(t==='order_messages')return out(vars.messages||[]);
 if(t==='delivery_locations')return out([{lat:6.1745,lng:-75.3355}]);
 return out([]);};}
async function shot(name,{role,ruta,vp,vars,pre,seed,after,full,clip,sinSesion}){
 const base=await start();const b=await chromium.launch({args:['--no-sandbox']});
 const c=await b.newContext({viewport:vp||{width:1280,height:800},deviceScaleFactor:vp&&vp.width<700?2:1.25,geolocation:{latitude:6.1755,longitude:-75.3338},permissions:['geolocation']});
 await c.route('**/*.supabase.co/**',handler(role,null,vars||{}));
 const fs=require('fs');const img=n=>fs.readFileSync(__dirname+'/'+n);
 await c.route(/^https?:\/\/(?!127)(?!.*supabase)/,r=>{const u=r.request().url();
   if(/tile\.openstreetmap|basemaps|tile/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('tile.png')});
   if(/flaticon/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('pin-red.png')});
   if(/marker-icon-2x-red/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('pin-red.png')});
   if(/marker-icon-2x-green/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('pin-green.png')});
   if(/marker-icon/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('pin-blue.png')});
   if(/marker-shadow/.test(u))return r.fulfill({status:200,contentType:'image/png',body:img('shadow.png')});
   return r.abort();});
 const user={id:'u-'+role,aud:'authenticated',role:'authenticated',email:role+'@ejemplo.co',user_metadata:{role,full_name:'Demo'},app_metadata:{}};
 if(!sinSesion) await c.addInitScript(([k,v])=>localStorage.setItem(k,v),['sb-prueba-auth-token',JSON.stringify({access_token:jwt(user.id),refresh_token:'r',expires_in:7200,expires_at:Math.floor(Date.now()/1000)+7200,token_type:'bearer',user})]);
 await c.addInitScript(()=>localStorage.setItem('amioriente-onboarding-storage',JSON.stringify({state:{seen:{'home:guest':'x','customer_dashboard:u-cliente':'x','store_dashboard:u-tienda':'x','delivery_dashboard:u-domiciliario':'x'}},version:3})));
 if(seed)await c.addInitScript(([k,v])=>localStorage.setItem(k,v),seed);
 const p=await c.newPage();p.on('pageerror',e=>console.log('  [pageerror]',name,String(e).slice(0,100)));
 await p.goto(base+ruta,{waitUntil:'networkidle'});await p.waitForTimeout(2200);
 if(pre)await pre(p);
 await p.screenshot({path:`${OUT}/${name}.png`,fullPage:!!full});console.log('ok',name);
 await b.close();srv.close();
}
module.exports={shot,scene,ord,DELIV,STORE,ITEMS,CUST,DRIVER,ago};
