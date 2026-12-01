const records = marketData.map(([id, name, type, total, ...values]) => ({
  id, name, type, total, hours: values.slice(0, 6), industry: values[6]
}));
const recordsById = new Map(records.map(record => [record.id, record]));
const groups = [
  ["홍대·연남", "#79c9ff", [3120103,3120104,3120102,3110564], [20.07,73], [27,34]],
  ["을지로", "#c398ff", [3120031,3120029,3120026,3120033,3120032], [49.48,53.71], [73,34]],
  ["성수", "#6ce5cb", [3120052,3110131,3110137,3110134,3110132], [32,45], [72,53]],
  ["여의도", "#f8cc87", [3120149,3120150,3120148,3120146,3120145], [41.15,76.17], [27,54]],
  ["강남", "#ff91ba", [3120189,3120197,3120210,3120198,3110958], [68.47,81.84], [30,76]],
  ["잠실", "#a2a8ff", [3001495,3120225,3120227,3111011,3120226], [76.7,34.31], [74,77]]
].map(([name,color,ids,desktop,mobile]) => {
  const members = ids.map(id => recordsById.get(id)).filter(Boolean);
  return {name,color,desktop,mobile,members,total:members.reduce((sum, item) => sum + item.total, 0)};
});
const districtUrl = (group, member) => "district.html?district=" + encodeURIComponent(group.name) + (member ? "&market=" + member.id : "");
const bubbleHues = [28,108,0,228,176,62];
