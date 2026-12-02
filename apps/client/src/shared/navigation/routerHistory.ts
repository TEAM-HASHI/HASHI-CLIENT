export const getRouterHistoryIndex = () => {
  const index: unknown = window.history.state?.idx
  return typeof index === 'number' ? index : undefined
}
