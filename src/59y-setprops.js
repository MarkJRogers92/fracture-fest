// Chain reaction props. Each moving body has one merged mesh, centred on its
// collider and facing the approach (-Z). Duplicate props share their buffers.
const SetProps = (() => {
  const sizes = {
    forklift:[1.55,2,2.55], trolley:[1.35,1.1,1], dj:[2.5,1.35,1],
    truss:[5,.6,.55], cart:[.8,1,1.25], kiosk:[1.6,1.35,1],
    return:[1.65,1.25,1.5], ball:[.78,.78,.78], crate:[.82,.82,.82],
    panel:[2.85,1.65,.18], ramp:[2.85,.23,3.8],
  };
  const decals = [
    ['BULK BARN','#fff3ce','#a70923'], ['JUST MARRIED','#741f42','#ffedc3'],
    ['DJ   SLIPPED   DISC','#171936','#8fffee'], ['FINAL SALE','#c41839','#fff6c9'],
    ['RETURN','#231946','#8dffff'], ['FRAGILE','#fff1cc','#ad1426'],
    ['BREAK THROUGH','#1b2737','#ffdc4b'],
  ];
  const ink=0x141c29, tire=0x0b101a, grey=0x465467, tin=0xb6c7d4, cream=0xfff9e6;
  const pink=0xf44a81, cherry=0xd31833, gold=0xf8b04c, yellow=0xffc118, teal=0x34ded7;
  const pi=Math.PI, sides=[-1,1], cache=new Map();
  let material;
  function paint(){
    if(material)return material;
    // Leave the last band white for all plain vertex colours. The gutter
    // around each print keeps distant signs clean at small mip sizes.
    const map=makeTex(512,1024,g=>{
      g.fillStyle='white';g.fillRect(0,0,512,1024);
      decals.forEach(([text,bg,fg],i)=>{
        const y=128*i;
        g.fillStyle=bg;g.fillRect(0,y,512,128);
        g.fillStyle=fg;
        for(const h of [17,106])g.fillRect(19,y+h,474,5);
        g.font='79px Bungee, sans-serif';g.textAlign='center';g.textBaseline='middle';
        g.fillText(text,256,y+64,448);
      });
    });
    material=std(0xffffff,.51,.11,{map,vertexColors:true});
    return material;
  }
  function build(id){
    const parts=[];
    function part(shape,x,y,z,tint,print=-1){
      const geo=shape.index?shape.toNonIndexed():shape;
      geo.translate(x,y,z);
      const {uv,position}=geo.attributes;
      const rgb=new THREE.Float32BufferAttribute(new Float32Array(position.count*3),3);
      const c=typeof tint==='function'?null:new THREE.Color(tint);
      for(let i=0;i<position.count;i++){
        const col=c||tint(position.getX(i),position.getY(i),position.getZ(i));
        rgb.setXYZ(i,col.r,col.g,col.b);
        if(print<0)uv.setXY(i,.5,.0625);
        else uv.setXY(i,(10+492*uv.getX(i))/512,1-(128*print+9+110*(1-uv.getY(i)))/1024);
      }
      geo.setAttribute('color',rgb);
      parts.push(geo);
    }
    function box(x,y,z,w,h,d,c,r=0){
      part(r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d),x,y,z,c);
    }
    function cyl(x,y,z,r,h,c,axis='y',n=12){
      const g=new THREE.CylinderGeometry(r,r,h,n);
      if(axis==='z')g.rotateX(pi/2);
      if(axis==='x')g.rotateZ(pi/2);
      part(g,x,y,z,c);
    }
    function strut(x,y,z,u,v,k,r,c){
      const dir=V3(u-x,v-y,k-z), len=dir.length();
      const g=new THREE.CylinderGeometry(r,r,len,6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),dir.normalize()));
      part(g,(x+u)/2,(y+v)/2,(z+k)/2,c);
    }
    function print(i,x,y,z,w,h,top=false,back=false){
      const g=new THREE.PlaneGeometry(w,h).rotateY(back?0:pi);
      if(top)g.rotateX(pi/2);
      part(g,x,y,z,0xffffff,i);
    }
    function wheels(x,z,r){
      for(const s of sides)for(const d of sides){
        const w=.72*r;
        cyl(s*x,r,d*z,r,w,tire,'x');
        cyl(s*(x+w*.49),r,d*z,r*.53,w*.15,tin,'x');
        box(s*x,r*1.84,d*z,w*.68,r*1.5,r*.8,grey);
      }
    }
    switch(id){
      case 'forklift': {
        // Short counterweight, wide black mast and yellow prongs.
        box(0,.47,-.48,1.23,.35,1.54,ink,.06);
        box(0,.68,-.56,1.38,.35,1.39,yellow,.064);
        box(0,.94,-1,1.35,.26,.52,yellow,.073);
        print(0,0,.732,-1.27,1.04,.238);
        print(0,0,1.081,-1,.97,.25,true);
        for(const s of sides){
          for(const z of [-.9,.018]){
            cyl(.63*s,.29,z,.29,.25,tire,'x',16);
            cyl(.752*s,.29,z,.18,.035,tin,'x');
            cyl(.769*s,.29,z,.094,.014,grey,'x');
            box(s*.56,1.30,z,.082,.98,.083,ink);
          }
          box(s*.54,.98,-1.255,.136,.084,.035,cherry);
          box(s*.442,1.01,.233,.1,1.81,.127,grey);
          box(s*.33,.504,.342,.125,.767,.091,ink);
          box(s*.33,.139,.8,.14,.085,.95,yellow,.02);
          box(s*.33,.141,1.174,.149,.093,.075,ink);
          box(s*.56,1.767,-.442,.12,.11,1.23,ink);
        }
        for(const z of [-.97,-.63,-.29,.05])box(0,1.77,z,1.22,.08,.096,yellow);
        box(0,.967,-.47,.54,.12,.52,grey,.05);
        box(0,1.16,-.73,.54,.45,.114,ink,.045);
        box(0,1.164,-.79,.26,.16,.018,grey);
        strut(0,.83,.01,0,1.228,-.085,.036,ink);
        part(new THREE.TorusGeometry(.161,.023,6,12).rotateX(pi/2-.36),0,1.23,-.085,ink);
        box(0,.67,.306,1,.13,.119,ink);
        cyl(.48,1.845,-.914,.118,.068,ink);
        cyl(.48,1.94,-.914,.087,.126,0xff5c00);
        break;
      }
      case 'trolley': {
        wheels(.52,.336,.094);
        box(0,.248,0,1.35,.101,1,gold,.04);
        box(0,.375,0,1.27,.197,.94,0x812542,.035);
        print(1,0,.375,-.478,.9,.187);
        print(1,0,.375,.478,.9,.187,false,true);
        box(0,.494,0,1.334,.072,.977,cream,.021);
        for(const s of sides){
          cyl(s*.53,.635,0,.047,.224,gold);
          cyl(s*.53,.759,0,.12,.046,gold);
          cyl(s*.53,.759,0,.089,.061,cream);
          for(let j=0;j<6;j++){
            const a=j*pi/3;
            part(new THREE.IcosahedronGeometry(.059,0),s*.53+.063*Math.sin(a),.697,.063*Math.cos(a),j%2?pink:0xffa7af);
          }
        }
        for(let i=0;i<3;i++){
          const r=.37-.094*i, y=.53+.158*i;
          cyl(0,y+.079,0,r,.157,cream,'y',20);
          cyl(0,y+.045,0,r+.006,.056,i%2?gold:pink,'y',20);
        }
        for(const s of sides){
          part(new THREE.TorusGeometry(.057,.012,5,16).rotateY(s*.33),s*.037,1.044,0,gold);
        }
        break;
      }
      case 'dj': {
        box(0,.51,0,2.478,1.02,.944,ink,.045);
        box(0,1.054,0,2.5,.084,1,tin,.024);
        box(0,.537,-.481,1.138,.865,.056,0x21183a);
        print(2,0,.704,-.52,1.1,.252);
        box(0,.739,.481,1.044,.219,.057,grey);
        for(let j=0;j<6;j++)cyl((j-2.5)*.15,.74,.51,.049,.046,j%2?cherry:cream,'z',8);
        for(let j=-5;j<=5;j++) {
          const h=.12+.069*((j*j+3)%4);
          box(j*.086,.192+h/2,-.52,.054,h,.054,j%3?teal:pink);
        }
        for(const s of sides){
          const x=s*.905;
          box(x,.517,.48,.494,.813,.044,grey);
          for(let j=0;j<6;j++)box(x,.272+j*.098,.508,.389,.049,.026,tire);
          for(const [y,r] of [[.36,.268],[.799,.136]]){
            cyl(x,y,-.484,r,.088,s===1?pink:teal,'z',20);
            cyl(x,y,-.515,r*.81,.062,tire,'z',20);
            cyl(x,y,-.553,r*.39,.054,grey,'z');
          }
          cyl(s*.63,1.14,0,.409,.106,tire,'y',24);
          cyl(s*.63,1.2,0,.16,.025,s===1?pink:teal,'y',16);
          cyl(s*.63,1.217,0,.037,.035,cream);
          strut(s*1.052,1.206,-.235,s*.829,1.245,.098,.036,tin);
          cyl(s*1.052,1.171,-.235,.07,.15,grey);
          box(s*.114,1.15,0,.15,.124,.762,grey);
          for(let j=0;j<4;j++)cyl(s*.114,1.265,j*.16-.25,.046,.115,j%2?ink:cream);
        }
        break;
      }
      case 'truss': {
        const warm=new THREE.Color(3.4,1.4,.9),cool=new THREE.Color(.86,2.9,3.4);
        for(const s of sides)for(const z of [-.15,.15])cyl(0,.427+s*.119,z,.038,5,tin,'x',8);
        for(const s of sides)for(let i=0;i<20;i++){
          const x=i*.25-2.5, h=i%2?.546:.308;
          strut(x,h,s*.15,x+.25,.854-h,s*.15,.022,grey);
        }
        for(let i=0;i<8;i++){
          const x=i*.644-2.254;
          box(x,.317,0,.138,.26,.257,grey);
          cyl(x,.166,0,.166,.398,ink,'z');
          for(const s of sides)cyl(x,.166,s*.211,.142,.065,i%2?0xff3584:0x59ffff,'z');
          cyl(x,.166,-.25,.09,.035,i%2?warm:cool,'z');
        }
        break;
      }
      case 'cart': {
        wheels(.304,.39,.087);
        box(0,.227,0,.691,.047,.859,grey);
        box(0,.432,0,.666,.044,.862,tin);
        for(const s of sides){
          strut(s*.314,.206,.374,s*.33,.429,-.285,.031,tin);
          strut(s*.31,.216,-.397,s*.363,.973,-.591,.028,tin);
          for(let i=0;i<7;i++){
            const z=.143*i-.429;
            strut(s*.324,.44,z,s*.378,.894,z*1.37,.0125,tin);
          }
          for(let i=0;i<5;i++){
            const x=i*.136-.272;
            strut(x,.442,s*.418,x*1.15,.9,s*.57,.014,tin);
          }
          for(const y of [.612,.748,.883]){
            const z=.421+(y-.43)*.347,x=.324+(y-.43)*.122;
            box(s*x,y,0,.029,.03,z*2,tin);
            box(0,y,s*z,x*2,.036,.03,tin);
          }
        }
        cyl(0,.966,-.585,.044,.8,cherry,'x');
        box(0,.687,-.559,.484,.19,.04,cherry);
        print(3,0,.687,-.588,.463,.136);
        break;
      }
      case 'kiosk': {
        box(0,.09,0,1.48,.18,.88,ink);
        box(0,.435,0,1.56,.532,.967,cherry,.037);
        print(3,0,.44,-.494,1.467,.388);
        print(3,0,.44,.494,1.467,.388,false,true);
        box(0,.748,0,1.6,.122,1,cream,.034);
        for(let i=0;i<4;i++){
          const x=(i-1.5)*.369, h=[.31,.414,.324,.407][i];
          box(x,.808+h*.5,i%2?.087:-.097,.343,h,.467,[pink,teal,0xffca20,0x8355dd][i]);
          for(const s of sides)part(new THREE.TorusGeometry(.094,.017,5,12,pi),x,.808+h,i%2?.087+s*.139:-.097+s*.139,cream);
          box(x,.929,i%2?-.15:-.335,.109,.091,.014,cream);
        }
        break;
      }
      case 'return': {
        // Flared mouth, twin entry rails and matching pinstripes.
        box(0,.584,.175,1.45,1.168,1.076,0x281747,.123);
        box(0,.111,-.299,1.547,.222,.862,ink,.076);
        for(const s of sides){
          box(s*.694,.57,.155,.243,1.14,1.085,0xd62c70,.09);
          for(const [y,c] of [[.289,teal],[.41,0xffae31],[.531,pink]])box(s*.813,y,.108,.044,.078,.86,c);
          cyl(s*.331,.225,-.55,.052,.44,tin,'z',8);
        }
        cyl(0,.65,-.363,.559,.039,0x090722,'z',28);
        // The dark interior flares out into a polished double rim.
        const throat=new THREE.CylinderGeometry(.51,.323,.188,28,1,true).rotateX(-pi/2);
        const winding=throat.index.array;
        for(let i=0;i<winding.length;i+=3)[winding[i],winding[i+1]]=[winding[i+1],winding[i]];
        throat.computeVertexNormals();
        part(throat,0,.65,-.473,0x211037);
        part(new THREE.TorusGeometry(.528,.067,8,28),0,.65,-.52,teal);
        part(new THREE.TorusGeometry(.471,.032,7,28),0,.65,-.567,0xd62465);
        print(4,0,1.18,.17,1.174,.36,true);
        break;
      }
      case 'ball': {
        // Marbled resin and three inset-looking finger sockets.
        const plum=new THREE.Color(0x5019bd), rose=new THREE.Color(0xfe337a);
        part(new THREE.SphereGeometry(.39,36,24),0,0,0,(x,y,z)=>
          plum.clone().lerp(rose,.46+.45*Math.sin(15*y+7*z+2*Math.sin(13*x-5*z))));
        for(const [x,y] of [[-.095,.195],[.095,.195],[0,.04]]){
          const n=V3(x,y,-Math.sqrt(.39**2-x*x-y*y));
          const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),n.clone().normalize());
          part(new THREE.CylinderGeometry(.05,.05,.012,12).applyQuaternion(q),n.x,n.y,n.z,0x120b21);
        }
        break;
      }
      case 'crate': {
        box(0,0,0,.799,.799,.799,0xc78042,.028);
        for(const s of sides){
          box(0,.402*s,0,.16,.016,.799,0xf6d294);
          box(0,0,s*.402,.16,.803,.016,0xf6d294);
          box(s*.403,0,0,.014,.199,.79,0xa45f2c);
        }
        print(5,0,.114,-.42,.594,.182);
        box(.196,.401,-.095,.189,.016,.29,cream);
        for(let i=0;i<7;i++)box(.198,.413,-.185+i*.014,.14,.008,i%2?.005:.011,ink);
        break;
      }
      case 'panel': {
        for(let i=0;i<9;i++)box((i-4)*.314,.824,0,.306,1.648,.115,i%2?0xb36b38:0xd18b4a);
        for(const s of sides){
          box(0,.821+s*.546,-.055,2.85,.238,.077,ink);
          for(let j=-5;j<=5;j++){
            part(new THREE.BoxGeometry(.135,.285,.022).rotateZ(-.56),j*.245,.821+s*.546,-.101,yellow);
          }
        }
        print(6,0,.82,-.071,2.19,.553);
        part(new THREE.BoxGeometry(2.96,.19,.048).rotateZ(.414),0,.823,.073,0x904626);
        for(const s of sides)for(let j=0;j<2;j++)cyl(s*(1.309-j*.116),.822+s*(.579-j*.053),.102,.025,.032,grey,'z',8);
        break;
      }
      case 'ramp': {
        box(0,0,0,2.8,.177,3.8,grey);
        for(const z of [-1.4,0,1.4])box(0,-.089,z,2.61,.059,.13,ink);
        for(const s of sides){
          box(s*1.36,0,0,.13,.23,3.794,yellow);
          for(let j=-3;j<=3;j++)box(s*1.36,.11,j*.5,.136,.028,.226,ink);
        }
        // A continuous V on the upper face so the two arms never overlap.
        const arrow=new THREE.Shape();
        arrow.moveTo(0,-.54);
        for(const [x,y] of [[1.08,.07],[1.08,.4],[0,-.21],[-1.08,.4],[-1.08,.07]])arrow.lineTo(x,y);
        arrow.closePath();
        for(const z of [-1.16,-.1,.96]){
          const chevron=new THREE.ExtrudeGeometry(arrow,{depth:.029,bevelEnabled:false}).rotateX(-pi/2);
          part(chevron,0,.078,z,0xffda26);
        }
        break;
      }
      default:throw new Error('Unknown set prop '+id);
    }
    const shape=mergeGeometries(parts);
    shape.center();
    const {x,y,z}=shape.boundingBox.getSize(V3()),[w,h,d]=sizes[id];
    shape.scale(w/x,h/y,d/z);
    return shape;
  }
  function make(id){
    if(!cache.has(id))cache.set(id,build(id));
    const obj=new THREE.Mesh(cache.get(id),paint());
    obj.name='set-'+id;
    obj.castShadow=obj.receiveShadow=true;
    return obj;
  }
  return {make};
})();
