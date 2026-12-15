import sharp from 'sharp'
const args=process.argv.slice(2),col=+(process.env.COL||3),w=+(process.env.W||432),h=w*9/16,dir=process.env.DIR||'review'
const compos=await Promise.all(args.map(async(el,i)=>({input:await sharp(dir+'/'+el+'.jpg').resize(w).toBuffer(),left:(i%col)*w,top:Math.floor(i/col)*h})))
await sharp({create:{width:w*col,height:h*Math.ceil(args.length/col),channels:3,background:'#151515'}}).composite(compos).jpeg({quality:92}).toFile('review/sheet.jpg')
