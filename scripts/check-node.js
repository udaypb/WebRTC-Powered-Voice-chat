if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('WebRT needs Node.js 22 or newer. Install a current LTS release and try again.');
  process.exit(1);
}
