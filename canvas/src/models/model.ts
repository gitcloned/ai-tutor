export * from '../../../diagrams/library/unit-cubes/logic';
import {validateModel,type Model} from '../../../diagrams/library/unit-cubes/logic';
export async function loadModel(id:string, signal:AbortSignal):Promise<Model> {
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid model ID.');
  const base=import.meta.env.VITE_MODEL_BASE_URL || '/api/models';
  const response=await fetch(`${base}/${id}/manifest.json`,{signal});
  if(!response.ok) throw new Error(`Could not load ${id}. Check the teaching resource server.`);
  const model=validateModel(await response.json());
  if(model.id!==id) throw new Error('Model ID does not match its package.');
  return model;
}
