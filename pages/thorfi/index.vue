<script>
export default {
  middleware({ redirect }) {
    return redirect(
      process.env.NETWORK === 'chainnet' ? '/thorfi/synths' : '/thorfi/tcy'
    )
  },
}
</script>
