// Before dispatch, a closed upload can be abandoned. Once dispatched,
// only completion of the controller's promise releases the reservation.
module.exports = function analysisLimit(max = 2) {
  let active = 0;
  return (upload, run) => (req,res,next) => {
    if (active >= max) return res.status(429).json({error:'Aguarde as análises em andamento.'});
    active++;
    let state='upload';
    const release=()=>{
      if(state==='done')return;
      state='done';
      active--;
      res.off('close',abandon);
      res.off('finish',abandon);
    };
    function abandon(){if(state==='upload')release();}
    res.once('close',abandon);
    res.once('finish',abandon);
    try {
      upload(req,res,error=>{
        if(state!=='upload')return;
        if(error || req.aborted || res.destroyed){
          release();
          if(error)next(error);
          return;
        }
        state='running';
        Promise.resolve().then(()=>run(req,res,next)).finally(release).catch(next);
      });
    } catch(error){abandon();next(error);}
  };
};
