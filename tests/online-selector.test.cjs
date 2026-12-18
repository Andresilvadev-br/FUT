const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname,'../src/online-career.js'),'utf8');
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
test('seletor online usa país, divisão e clube e só envia escolha após confirmação', async () => {
  const countries = [{code:'BRA',name:'Brasil',divisions:[{number:1,name:'Série A'},{number:2,name:'Série B'}]},{code:'ARG',name:'Argentina',divisions:[{number:1,name:'Primera División'}]}];
  const club = (id,name,division,strength) => ({id,name,division,strength,ratings:{ATA:strength,MEI:strength-1,DEF:strength-2}});
  const clubs = {BRA:[club('f','Flamengo',1,85),club('p','Palmeiras',1,87),club('s','Sport',2,76)], ARG:[club('r','River Plate',1,86)]};
  const career = {id:'test',name:'Liga dos amigos',countries:['BRA','ARG'],status:'lobby',mode:'agendado',coaches:[{name:'André',username:'andre',me:true,clubId:null},{name:'Bia',username:'bia',clubId:'p'}],maxCoaches:4,owner:true};
  const requests = [];
  const form = {};
  const O = {esc, _ui:{form,page:'leagues'}, signedIn:()=>true, me:()=>({profile:{displayName:'André'}}), rerender(){}, busy:(_,task)=>task(),
    button:(title,action,value,style,disabled)=>'<button data-action="'+action+'" data-value="'+esc(value)+'"'+(disabled?' disabled':'')+'>'+title+'</button>',
    async call(method,url,{body}={}) { requests.push({method,url,body});
      if(url==='/v1/careers/catalog')return {data:{countries}};
      if(url==='/v1/careers')return {data:{careers:[career]}};
      if(url.includes('/clubs?'))return {data:{clubs:clubs[url.split('=')[1]]}};
      if(url.endsWith('/club')) {career.coaches[0].clubId=body.clubId;return {data:career};}
      throw Error(url);
    }};
  const context = vm.createContext({BrasfcOnline:O,document:{querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>({}),head:{appendChild(){}}},setInterval:()=>1,clearInterval(){}});
  vm.runInContext(code,context);
  const online = context.BrasfcOnlineCareer; online.setApp({crest:(id,info,size)=>'<span class="crest '+size+'">'+esc(info.name)+'</span>'});
  await online.refresh(); await online.act('online-oc-lobby','test');
  let html=online.section('leagues');
  assert.match(html,/world-picker-tile/); assert.match(html,/Flamengo/); assert.match(html,/Série A/); assert.match(html,/ATA/);
  await online.act('online-oc-club-step','1'); html=online.section('leagues');
  assert.match(html,/Ocupado por Bia/); assert.match(html,/data-action="online-oc-club" data-value="p" disabled/);
  await online.act('online-oc-division-step','1'); html=online.section('leagues');
  assert.match(html,/Sport/); assert.match(html,/Série B/);
  await online.act('online-oc-country-step','1'); html=online.section('leagues');
  assert.match(html,/River Plate/); assert.match(html,/Primera División/);
  assert.equal(requests.filter(r=>r.method==='PUT').length,0);
  await online.act('online-oc-club','r'); html=online.section('leagues');
  assert.match(html,/Clube selecionado/);
  assert.equal(requests.filter(r=>r.method==='PUT').length,1);
  assert.equal(career.coaches[0].clubId,'r');
});
