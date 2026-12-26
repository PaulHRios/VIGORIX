import {readApple} from './apple.js'
self.onmessage=async({data:{file,options}})=>{
 try{self.postMessage({result:await readApple(file,options,progress=>self.postMessage({progress}))})}
 catch(error){self.postMessage({error:error.message})}
}
