const datasets=['children','trips','invoices','notifications'];
// Works with legacy single-response exports and explicit SQL dataset cursors.
// Bounds prevent an accidental infinite loop or a partial download presented as complete.
export async function collectAccountExport({fetchPage,parentId,maxPages=100,maxRecords=20000}){
 if(typeof fetchPage!=='function'||typeof parentId!=='string'||!parentId)throw Error('Account export is unavailable.');
 const cursors={},finished=new Set();let result,total=0;
 for(let page=0;page<maxPages;page++){
  const response=await fetchPage({limit:200,...cursors});
  const data=response?.data;if(!data||typeof data!=='object'||Array.isArray(data))throw Error('No account data returned.');
  if(data.parent?._id&&String(data.parent._id)!==parentId)throw Error('Account export ownership changed.');
  if(!result)result={...data,...Object.fromEntries(datasets.filter(name=>Array.isArray(data[name])).map(name=>[name,[]]))};
  if(response.pagination&&Object.keys(response.pagination).some(name=>!datasets.includes(name)))throw Error('This export format needs an app update.');
  for(const name of datasets){
   if(finished.has(name))continue;
   const items=data[name];if(items!==undefined&&!Array.isArray(items))throw Error('Incomplete account export.');
   const paging=response.pagination?.[name];
   if(response.pagination&&(!paging||typeof paging.hasMore!=='boolean'))throw Error('Incomplete export pagination.');
   total+=(items?.length??0);if(total>maxRecords)throw Error('This export needs support assistance. No partial file was downloaded.');
   if(items)result[name].push(...items);
   if(!paging?.hasMore){finished.add(name);continue;}
   const next=paging.nextCursor,previous=cursors['after_'+name];
   if(typeof next!=='string'||!next||next.length>128||next===previous||!items?.length||String(items.at(-1)?._id)!==next)throw Error('Export pagination did not advance.');
   cursors['after_'+name]=next;
  }
  if(finished.size===datasets.length)return result;
 }
 throw Error('This export needs support assistance. No partial file was downloaded.');
}
