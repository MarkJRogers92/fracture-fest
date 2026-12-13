// Keep both saves and session recovery on a stable, served origin across reloads.
const http = require('node:http'),fs = require('node:fs'),path = require('node:path');
module.exports = async function gameOrigin(){
  const html = path.resolve(process.env.FF_TEST_HTML || path.join(__dirname,'../../index.html'));
  const server = http.createServer((req,res)=>{
    if(req.url.split('?')[0]!=='/index.html'){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    fs.createReadStream(html).pipe(res);
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  server.unref();
  return 'http://127.0.0.1:'+server.address().port+'/index.html';
};
