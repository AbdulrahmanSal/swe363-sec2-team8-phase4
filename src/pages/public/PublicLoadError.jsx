import EmptyState from '../../components/common/EmptyState.jsx'

export default function PublicLoadError({ title, error, retry }) {
  return (
    <div role="alert">
      <EmptyState title={title} message={error.message} action={<button type="button" onClick={retry}>Try again</button>} />
    </div>
  )
}
