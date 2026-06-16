import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';

// const app = http.createServer((req,res)=>{
//     // res.writeHead(200, {'Content-Type': 'text/plain'});
//     // res.end('Hello World\n');
//     //res.end(os.cpus().length.toString());

//       const ip =
//     req.headers["x-forwarded-for"]?.split(",")[0] ||
//     req.socket.remoteAddress;

//   res.writeHead(200, { "Content-Type": "text/plain" });
//   res.end(`Your IP: ${ip}`);
// })

// const file = path.join(process.cwd(), 'test.txt');

// fs.writeFileSync(file, 'Hello World!');



const newPromise = new Promise((resolve,reject)=>{
    console.log("Promise started");
    
    setTimeout(()=>{resolve("Promise resolved");}, 5000);

    reject("Promise rejected");
});

// newPromise.then((data)=>{console.log(data)}).catch((data)=>{console.log(data)});

async function myFunction(){
    try{
        const result = await newPromise;
    console.log(result);
    }catch(err){
        console.log(err);
    }
    finally{
        console.log("Promise finally");
    }
}

myFunction();
// app.listen(3000,()=>{console.log("Server Running")});
