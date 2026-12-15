const {shot,ord,DELIV,STORE,CUST,DRIVER,ago}=require('./scenes.cjs');
const OUT=process.argv[2], only=process.argv[3];
const ID={o1:'a3f9c2d1-1111-4111-8111-000000000001',o2:'7be41d90-2222-4222-8222-000000000002',o3:'c58d03fa-3333-4333-8333-000000000003',o4:'1e6a77b4-4444-4444-8444-000000000004'};
const luisa={full_name:'Luisa Marín',phone:'3000000003'}, carlos={full_name:'Carlos Ruiz',phone:'3000000004'};
const cart=['cart-storage-u-cliente',JSON.stringify({items:[{id:'p1',name:'Bandeja paisa',price:28000,quantity:2,image_url:null,store_id:'s1',stores:{name:'Restaurante La Brasa'}},{id:'p2',name:'Limonada de coco',price:9000,quantity:2,image_url:null,store_id:'s1',stores:{name:'Restaurante La Brasa'}}]})];
const M={width:390,height:844};
const delivOrder=(status)=>({...DELIV('Asignado'),orders:{...ord(ID.o3,status,25,{profiles:carlos}),order_items:[{quantity:2,products:{name:'Bandeja paisa'}},{quantity:2,products:{name:'Limonada de coco'}}]}});
const P=[
  {id:'p1',name:'Bandeja paisa',price:28000,stock:12,image_url:null,store_id:'s1',description:'Fríjoles, arroz, carne molida, chicharrón, huevo y arepa.'},
  {id:'p2',name:'Sancocho de gallina',price:24000,stock:8,image_url:null,store_id:'s1',description:'Sancocho tradicional con gallina criolla.'},
  {id:'p3',name:'Limonada de coco',price:9000,stock:30,image_url:null,store_id:'s1',description:'Limonada cremosa de coco.'},
  {id:'p4',name:'Arepa con queso',price:6000,stock:25,image_url:null,store_id:'s1',description:'Arepa de maíz con queso fresco.'}];
const D={width:1400,height:831};
// Páginas públicas (sin sesión) y pantallas con el encabezado del sitio: muestran el logo.
const jobs={
 'p-home':()=>shot('p-home',{role:'cliente',sinSesion:true,ruta:'/',vp:D,vars:{}}),
 'p-directorio':()=>shot('p-directorio',{role:'cliente',sinSesion:true,ruta:'/servicios',vp:{width:1400,height:875},vars:{}}),
 'p-productos':()=>shot('p-productos',{role:'cliente',ruta:'/productos',vp:{width:1400,height:875},vars:{products:P}}),
 'p-turismo':()=>shot('p-turismo',{role:'cliente',sinSesion:true,ruta:'/turismo',vp:D,vars:{}}),
 'p-precios':()=>shot('p-precios',{role:'cliente',sinSesion:true,ruta:'/precios',vp:D,vars:{}}),
 'c-checkout':()=>shot('c-checkout',{role:'cliente',ruta:'/checkout',vp:{width:1280,height:1000},seed:cart,pre:async p=>{await p.locator('input').first().fill('Cra 31 #27-10, barrio El Centro, Marinilla');await p.locator('textarea').first().fill('Portería, torre 2. Timbre 301.');}}),
 'c-confirmacion':()=>shot('c-confirmacion',{role:'cliente',ruta:'/confirmacion-pedido?order_id='+ID.o1,vars:{confirm:ord(ID.o1,'Pendiente de pago en efectivo',0)}}),
 'c-pendiente':()=>shot('c-pendiente',{role:'cliente',ruta:'/cliente/dashboard?tab=pedidos',vp:M,vars:{customerOrders:[ord(ID.o1,'Pendiente de pago en efectivo',2)]}}),
 'c-encurso':()=>shot('c-encurso',{role:'cliente',ruta:'/cliente/dashboard?tab=pedidos',vp:M,full:true,vars:{customerOrders:[ord(ID.o3,'En curso',25,{deliveries:{...DELIV('Asignado'),delivery_person_id:'u-domiciliario'}})]}}),
 'c-chat':()=>shot('c-chat',{role:'cliente',ruta:'/cliente/dashboard?tab=pedidos',vp:M,full:true,vars:{customerOrders:[ord(ID.o3,'En curso',25,{deliveries:{...DELIV('Asignado'),delivery_person_id:'u-domiciliario'}})],messages:[{id:'m1',order_id:ID.o3,sender_id:'u-domiciliario',body:'Hola, ya recogí tu pedido y voy en camino.',created_at:ago(6)},{id:'m2',order_id:ID.o3,sender_id:'u-cliente',body:'Perfecto, estoy en la portería.',created_at:ago(5)},{id:'m3',order_id:ID.o3,sender_id:'u-domiciliario',body:'Ya llegué',created_at:ago(1)}]},pre:async p=>{await p.getByRole('button',{name:/Mensajes/}).first().click();await p.waitForTimeout(900);}}),
 't-pendientes':()=>shot('t-pendientes',{role:'tienda',ruta:'/tienda/dashboard/pedidos',vars:{orders:[ord(ID.o1,'Pendiente de pago en efectivo',2),ord(ID.o2,'Pendiente de pago en efectivo',9,{profiles:luisa})]}}),
 't-flujo':()=>shot('t-flujo',{role:'tienda',ruta:'/tienda/dashboard/pedidos',vars:{orders:[ord(ID.o1,'Confirmado',4),ord(ID.o2,'En preparación',14,{profiles:luisa}),ord(ID.o3,'Listo para recogida',25,{profiles:carlos})]}}),
 'd-disponibles':()=>shot('d-disponibles',{role:'domiciliario',ruta:'/domiciliario/dashboard',vp:M,vars:{available:[ord(ID.o3,'Listo para recogida',25,{profiles:carlos}),ord(ID.o4,'Listo para recogida',40,{profiles:luisa})]},pre:async p=>{await p.getByRole('button',{name:'Conectarme'}).first().click().catch(()=>{});await p.waitForTimeout(600);}}),
 'd-encurso':()=>shot('d-encurso',{role:'domiciliario',ruta:'/domiciliario/dashboard',vp:M,full:true,vars:{inProgress:[delivOrder('En curso')]},pre:async p=>{await p.locator('#tab-trigger-curso').click();await p.waitForTimeout(900);}}),
 'd-ganancias':()=>shot('d-ganancias',{role:'domiciliario',ruta:'/domiciliario/dashboard',vp:M,full:true,vars:{history:[1,2,3,4,5].map(i=>({id:'h'+i,delivery_person_id:'u-domiciliario',status:'Entregado',delivered_at:ago(i*180),orders:{total:80000,delivery_fee:4000,delivery_address:'Cra 31 #27-10, Marinilla',stores:{name:'Restaurante La Brasa'}},delivery_payouts:{amount:2800,status:i<3?'paid':'pending',paid_at:i<3?ago(i*60):null}}))},pre:async p=>{await p.locator('[role=tab]').nth(3).click();await p.waitForTimeout(900);}}),
 't-finanzas':()=>shot('t-finanzas',{role:'tienda',ruta:'/tienda/dashboard/finanzas',vp:{width:1280,height:1100},vars:{payouts:[1,2,3].map(i=>({id:'p'+i,amount:2800,status:i===3?'paid':'pending',paid_at:i===3?ago(60):null,created_at:ago(i*120),deliveries:{delivery_person_id:'u-domiciliario',delivered_at:ago(i*120),profiles:{full_name:'Camilo Restrepo',phone:'3000000002'},orders:{id:ID.o3,store_id:'s1',delivery_fee:4000}}}))}}),
 't-resumen':()=>shot('t-resumen',{role:'tienda',ruta:'/tienda/dashboard',vars:{orders:[ord(ID.o1,'Pendiente de pago en efectivo',2),ord(ID.o2,'Confirmado',14,{profiles:luisa})]}}),
 'a-admin':()=>shot('a-admin',{role:'admin',ruta:'/admin',vp:{width:1280,height:1100},vars:{}}),
};
(async()=>{for(const k of Object.keys(jobs)){if(only&&!k.startsWith(only))continue;try{await jobs[k]();}catch(e){console.log('FAIL',k,String(e).slice(0,160));}}})();
