export type DiagramReference = {
  command: string;
  note?: string;
  attributes: {name:string;format:string;description:string;example:string;defaultValue:string}[];
  actions: {literal:string;description:string;example:string;scope:string}[];
  events: {name:string;when:string;purpose:string;delivery:string;parameters:{name:string;type:string;description:string}[];example:Record<string,unknown>}[];
};
