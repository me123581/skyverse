// Just enough of a stage to build the side bridges' traffic on.
export const context = () => ({
  u:new Proxy({},{get:()=>({value:0})}),tick(){},solid(){},contact(){},light(){},
  scene:{add(){}},material:()=>({uniforms:{}}),texture:()=>null
})
