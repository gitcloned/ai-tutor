const express=require('./cms/packages/backend/node_modules/express');
const root=__dirname+'/canvas/dist';
const app=express();
app.disable('x-powered-by');
// Serve only the public Android association under the hidden .well-known directory.
app.get('/.well-known/assetlinks.json', (_req, res) => {
  res.sendFile(root + '/.well-known/assetlinks.json', {dotfiles: 'allow'});
});
app.use(express.static(root,{setHeaders(res,file){if(file.endsWith('.html'))res.setHeader('Cache-Control','no-store')}}));
app.get('*',(req,res)=>{if(req.path.startsWith('/api/'))return res.sendStatus(404);res.setHeader('Cache-Control','no-store');res.sendFile(root+'/index.html')});
app.listen(Number(process.env.PORT),'127.0.0.1');
