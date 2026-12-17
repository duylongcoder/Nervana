// Apply the lattice in world coordinates so adjoining surfaces share the same grid.
// It is compiled with the normal world, keeping the first Perfect free of compilation.
const fragment=`
  if(counterSpace) {
    vec3 coord=counterWorld;
    vec3 spacing=fwidth(coord);
    vec3 widthPx=max(spacing,vec3(.0001));
    vec3 mask=smoothstep(vec3(.00015),vec3(.002),spacing);
    vec3 d=abs(fract(coord+.5)-.5)/widthPx;
    vec3 lines=(1.-smoothstep(vec3(.12),vec3(1.1),d))*mask;
    vec3 major=1.-smoothstep(vec3(.02),vec3(.06),abs(mod(coord+2.,4.)-2.));
    vec3 stroke=lines*(.21+.25*major);
    float edge=max(stroke.x,max(stroke.y,stroke.z));
    vec3 nodes=(1.-smoothstep(vec3(.75),vec3(2.2),d))*mask;
    float crossPoint=max(nodes.x*nodes.y,max(nodes.x*nodes.z,nodes.y*nodes.z));
    float luma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
    float wave=1.-smoothstep(.0,1.25,abs(length(coord.xz-counterOrigin)-counterAge*8.));
    float shade=.025+.5*luma+edge+crossPoint*.38+wave*(.04+edge);
    gl_FragColor.rgb=vec3(shade);
  }`
export function coat(root,uniforms){
  const materials=new Set()
  root.traverse(o=>{if(o.material)materials.add(o.material)})
  for(const material of materials){
    const key=material.customProgramCacheKey()
    const previous=material.onBeforeCompile.bind(material)
    material.customProgramCacheKey=()=>key+'|counterSpace'
    material.onBeforeCompile=(shader,renderer)=>{
      previous(shader,renderer)
      Object.assign(shader.uniforms,uniforms)
      if(material.isShaderMaterial){
        shader.fragmentShader='uniform bool counterSpace;\n'+shader.fragmentShader.replace(
          '#include <colorspace_fragment>',`#include <colorspace_fragment>
          if(counterSpace)gl_FragColor.rgb=vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1)));`)
        return
      }
      shader.vertexShader='varying vec3 counterWorld;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        counterWorld=(modelMatrix*vec4(transformed,1.)).xyz;`)
      shader.fragmentShader=`uniform bool counterSpace;
        uniform float counterAge;
        uniform vec2 counterOrigin;
        varying vec3 counterWorld;
        `+shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n'+fragment)
    }
  }
}
