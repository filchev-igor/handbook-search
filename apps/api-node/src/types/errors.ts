/** The one error body of the API (contract/openapi.yaml, components.schemas.Error). */
export type ErrorBody = {
  status: number;
  code: string;
  message: string;
};
