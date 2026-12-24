const fs=require('fs');let src=fs.readFileSync('C:/Users/stopi/genretube/app/catalog-data.js','utf8');src=src.replace('const REAL =','global.REAL =');eval(src);
const G={};for(const g of REAL.genres){G[g.id]=g}
const sub=(g,s)=>{const x=(G[g].subs||[]).concat(G[g].hsubs||[]).find(a=>a[0]===s);return x?x[1]:''};
const V={};for(const v of REAL.videos)V[v.id]=v;
const sets={
 hero:['PhW2BjFQCZM','YpKej05RgsY','MiUHjLxm3V0','_y9JuojAIg0'],
 cont:['Lhx1j6FShA8','Y0HfmYBlF8g','pWZ9ZVRQ0Nw','IQqtsm-bBRU','0V-4lQYNugA','gLkbK8h_9fc'],
 picks:['k3Q9UWWiPsQ','n_1wzYQwnts','hX21ctsGhNc','fK8I8b5NJHQ','v29ou094luc','HSRmfNDk87s','UkQfhwrlfJ4'],
 fresh:['uwGBBAv8PBI','p5xloHaYmvU','NBXu6Z9Fw_M','zqzk43bSdDI','k5yf-bbHjsY','mxpuV33vpNk','TumxO2glmPQ'],
 next:['B2482h_TNwg','cDxVYQrxeiQ','dX9CGRZwD-w','h9Z4oGN89MU','aoag03mSuXQ','Ozj_xU0rSyY','tz23G_UXCGA','aa6YISbAJEA','ksn5yrsC3Wg','tL9Lw250spc'],
 outside:['DAX2_mPr9W8','68zOvCLwcL8','wqGxqxePihE','mbb-KjhMmOI','l4w6808wJcU','X1QgbYxe9GI'],
};

// Up next on the Watch board: one list per filter, the same filters the app builds (watch-data.js)
const UN={
 ver:['WbM7GP7QoEM','NiCgcUTL9_Q','uXuQF_PPg5U','KfODG5REyss','eyZEqSPeMwg','J1WoNuemKOg','wt4p2oalmRY','GK2pZ_oVU1o'],
 phy:['o4TdHrMi6do','ln0zZcQXv38','YNqTamaKMC8','NtZaP8VMv0c','P-4pbFcERnk','85-p9EIEVUA','J-neAb97aVU','nCg3aXn5F3M'],
 sci:['kL9BTbIGxLg','NJLXdsO1GBI','e0xNxt9w1ew','4r9zmSYNKXo','d6Pcp944sRI','DoQ5RXflnuY','EURpmKn49ps','lUrEewYLIQg'],
 new:['NOM9XUR7tf0','XwN7sMTxU7E','BI7HXyCxjWo','0gi8ClsEf1E','gC9FTicGS3k','Ws9Z6tTkOGc'],
 cls:['Y0HfmYBlF8g','YNMkADpvO4w','HxwhCmO90UQ','mNj6Z5CbUB0','kPDzK_z9m78','FUH61gx149c','X3TAROotFfM','85-p9EIEVUA'],
 u30:['NtZaP8VMv0c','WbM7GP7QoEM','9szhjhO9epA','J1WoNuemKOg','kL9BTbIGxLg','YNqTamaKMC8','4r9zmSYNKXo','lUrEewYLIQg'],
 lng:['d6Pcp944sRI','KfODG5REyss','jLX1-tNnvEo','ID-K64Jk6JM','uYRdX1Q7l78','tMP5Pbx8I4s','aoag03mSuXQ','Swq8pmNgUQ4'],
 deep:['e0xNxt9w1ew','JNxQq3KFEM4','EURpmKn49ps','Q0lqBgO2xs4','SS2AbZVdk2A','iTcKalx_HFA','iKlLo0dY1Xo','bpGx61xNYhc'],
 fol:['AbNJtcEoqL8','N_6k_jd5pnA','fqZ9olqIEwM','0r6DrlY6Yqw','or7HNFrK3Lg','ddIkCLz1d_U','FaxbxdI64UM','_wpj-7r_Exs'],
 diff:['h6GWikWlAQA','JfZxOuc9Qwk','6x_NMytSA90','kU_gH36GG58','eKyYPSpiC9g','CQmFXgXsMEc','nIwdhPOVOUk','qMR3IXF2sWw'],
};
const out={genres:REAL.genres.map(g=>({id:g.id,name:g.name,color:g.color,count:g.count,creators:g.creators,new:g.new}))};
for(const k in sets)out[k]=sets[k].map(id=>{const v=V[id];if(!v){console.error('missing',id);return null}return {id,t:v.t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\uFE0F]/gu,'').replace(/\s{2,}/g,' ').trim(),ch:v.ch,dur:v.dur,g:v.g,gn:G[v.g].name,s:sub(v.g,v.s),views:v.views,pub:v.pub,why:v.why,sig:v.sig}});
const one=id=>{const v=V[id];if(!v){console.error('missing',id);return null}return {id,t:v.t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\uFE0F]/gu,'').replace(/\s{2,}/g,' ').trim(),ch:v.ch,dur:v.dur,g:v.g,gn:G[v.g].name,s:sub(v.g,v.s),views:v.views,pub:v.pub}};
out.un={};for(const k in UN)out.un[k]=UN[k].map(one);
fs.writeFileSync('data.json',JSON.stringify(out,null,1));
for(const k in sets)for(const v of out[k])console.log(k,v.id,v.dur,v.gn+'›'+v.s,'|',v.why,'|',v.t.slice(0,50));
