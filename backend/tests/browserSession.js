const {marker}=require('../src/lib/browserSession');
function headers(token=''){
  return {Origin:'https://localhost:5173','X-DeskHub-Request':'1',
    'X-DeskHub-Session':marker(token), Cookie:'__Host-deskhub='+token};
}
async function signIn(page,url,token) {
  process.env.CORS_ORIGINS=url+',https://localhost:5173';
  await page.browserContext().setCookie({name:'__Host-deskhub',value:token,
    domain:new URL(url).hostname,path:'/',secure:true,httpOnly:true,sameSite:'Strict'});
}
module.exports={headers,signIn};
