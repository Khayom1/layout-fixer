"use strict";
const {workerData,parentPort}=require("node:worker_threads");
globalThis.self=globalThis;
globalThis.postMessage=(message,transfer)=>parentPort.postMessage(message,transfer);
require("../../"+workerData.name);
parentPort.on("message",data=>self.onmessage({data}));
