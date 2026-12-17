/* Nominal coplanar patched conics in km and seconds. Target orbits are circular.
   GM and mean radii: https://ssd.jpl.nasa.gov/astro_par.html and /planets/phys_par.html */
const TransferOrbit=(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,day=86400,au=149597870.7;
  const earth={mu:398600.435507,radius:6371,orbit:au,alt:260};
  const sun={mu:132712440041.27942,radius:695700};
  const bodies={
    moon:{mu:4902.800118,radius:1737.4,orbit:384400,alt:100,days:3.6,angle:167.116},
    mars:{mu:42828.375816,radius:3389.5,orbit:1.52371*au,alt:300,days:235,angle:165}
  };
  const norm=p=>Math.hypot(...p),dir=p=>Math.atan2(p[1],p[0]);
  const along=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1]];
  const sub=(a,b)=>add(a,b,-1);
  const rotate=(p,a)=>along(norm(p),dir(p)+a);
  const sphere=(b,parent)=>b.orbit*(b.mu/parent.mu)**.4;
  function circular(mu,r,phase,time=0){
    const speed=Math.sqrt(mu/r),theta=phase+speed*time/r;
    return {p:along(r,theta),v:along(speed,theta+pi/2)};
  }
  // Stumpff functions for the universal variable formulation.
  function stumpff(z){
    if(Math.abs(z)<1e-5)return [.5-z/24+z*z/720,1/6-z/120+z*z/5040];
    const x=Math.sqrt(Math.abs(z));
    return z>0?[(1-Math.cos(x))/z,(x-Math.sin(x))/x**3]:
      [(1-Math.cosh(x))/z,(Math.sinh(x)-x)/x**3];
  }
  // Short-way, zero-revolution Lambert boundary value solution.
  function solve(mu,p,q,dt){
    const a=norm(p),b=norm(q),A=Math.sqrt(a*b+p[0]*q[0]+p[1]*q[1]);
    let low=-4*pi*pi,high=4*pi*pi,y;
    for(let i=0;i<80;i++){
      const z=(low+high)/2,[C,S]=stumpff(z);
      y=a+b+A*(z*S-1)/Math.sqrt(C);
      if(y<0||(y/C)**1.5*S+A*Math.sqrt(y)<dt*Math.sqrt(mu))low=z;
      else high=z;
    }
    const g=A*Math.sqrt(y/mu);
    return {v:add(q,p,y/a-1).map(n=>n/g),end:add(p,q,y/b-1).map(n=>-n/g)};
  }
  function ellipse(mu,p,v){
    const r=norm(p),a=1/(2/r-norm(v)**2/mu),n=Math.sqrt(mu/a**3);
    const ex=1-r/a,ey=(p[0]*v[0]+p[1]*v[1])/Math.sqrt(mu*a);
    const e=Math.hypot(ex,ey),k=Math.sqrt(1-e*e);
    const E0=Math.atan2(ey,ex),M0=E0-e*Math.sin(E0);
    const orientation=dir(p)-Math.atan2(k*Math.sin(E0),Math.cos(E0)-e);
    return t=>{
      const M=M0+n*t;
      let E=M+Math.sign(Math.sin(M))*.85*e;
      for(let i=0;i<12;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
      const x=Math.cos(E),y=Math.sin(E),w=n*a/(1-e*x);
      return {p:rotate([a*(x-e),a*k*y],orientation),v:rotate([-w*y,w*k*x],orientation)};
    };
  }
  // The encounter impact parameter fixes angular momentum at the requested periapsis.
  function hyperbola(b,r,v,sign){
    const rp=b.radius+b.alt,mu=b.mu,a=1/(norm(v)**2/mu-2/r);
    const e=1+rp/a,k=Math.sqrt(e*e-1),n=Math.sqrt(mu/a**3);
    const H=sign*Math.acosh((1+r/a)/e),span=Math.abs(e*Math.sinh(H)-H)/n;
    const axis=dir(v)-Math.atan2(k*Math.cosh(H),-Math.sinh(H));
    function at(t){
      const M=n*t;
      let h=Math.asinh(M/e);
      for(let i=0;i<12;i++)h-=(e*Math.sinh(h)-h-M)/(e*Math.cosh(h)-1);
      const x=Math.cosh(h),y=Math.sinh(h),w=n*a/(e*x-1);
      return {p:rotate([a*(e-x),a*k*y],axis),v:rotate([-w*y,w*k*x],axis)};
    }
    return {at,axis,span,edge:at(sign*span)};
  }
  function plan(mode){
    const mars=mode==='mars',body=bodies[mode],parent=mars?sun:earth;
    const dt=body.days*day,mu=parent.mu,parking=earth.radius+earth.alt,goal=body.radius+body.alt;
    const target=t=>circular(mu,body.orbit,body.angle*pi/180,t-dt);
    const origin=t=>mars?circular(mu,au,0,t):{p:[0,0],v:[0,0]};
    const from=origin(0),to=target(dt);
    let p=mars?from.p:[parking,0],q=to.p,arrival,escape,solution;
    // Iterate the sphere crossings, matching positions AND relative velocities.
    for(let i=0;i<32;i++){
      solution=solve(mu,p,q,dt);
      if(mars){
        escape=hyperbola(earth,sphere(earth,sun),sub(solution.v,from.v),1);
        p=add(from.p,escape.edge.p);
      }
      arrival=hyperbola(body,sphere(body,parent),sub(solution.end,to.v),-1);
      q=add(to.p,arrival.edge.p);
      if(!Number.isFinite(norm(q)))throw Error('Invalid encounter geometry');
    }
    const coast=ellipse(mu,p,solution.v);
    const departure=escape?escape.at(0):coast(0);
    const park=t=>circular(earth.mu,parking,dir(departure.p),t);
    const captured=t=>circular(body.mu,goal,arrival.axis,t);
    const injection=sub(departure.v,park(0).v),brake=sub(captured(0).v,arrival.at(0).v);
    const period=tau*goal/norm(captured(0).v);
    const duration=(escape?.span||0)+dt+arrival.span;
    return {body,parent,mode,mars,dt,park,escape,arrival,coast,origin,target,captured,injection,brake,period,duration};
  }
  return {plan,norm,dir,sub,earth};
})();
if(typeof module!=='undefined')module.exports=TransferOrbit;
