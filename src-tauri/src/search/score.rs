/// Ranks `name` against a lowercase, non-empty `query`. Higher is better;
/// `None` means no match.
pub fn score(query: &str, name: &str) -> Option<u32> {
    let name = name.to_lowercase();
    if name == query {
        return Some(100);
    }
    if name.starts_with(query) {
        return Some(90);
    }
    if words(&name).any(|word| word.starts_with(query)) {
        return Some(75);
    }
    if initials(&name).starts_with(query) {
        return Some(65);
    }
    if name.contains(query) {
        return Some(50);
    }
    // Several words may appear in any order: "report 2024", "code visual".
    query
        .split_whitespace()
        .all(|part| name.contains(part))
        .then_some(40)
}

fn words(name: &str) -> impl Iterator<Item = &str> {
    name.split(|c: char| !c.is_alphanumeric())
        .filter(|word| !word.is_empty())
}

fn initials(name: &str) -> String {
    words(name).filter_map(|word| word.chars().next()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn better_matches_rank_higher() {
        let ranked = ["code", "codex", "visual studio code", "barcode"]
            .map(|name| score("code", name).unwrap());
        assert!(ranked.windows(2).all(|pair| pair[0] > pair[1]));
    }

    #[test]
    fn matches_initials_and_loose_words() {
        assert!(score("vsc", "Visual Studio Code").is_some());
        assert!(score("code visual", "Visual Studio Code").is_some());
        assert_eq!(score("xyz", "Visual Studio Code"), None);
    }
}
